#!/usr/bin/env node
// Recette par PR sur une copie du corpus, chaîne de snapshots historisés (ADR 0016).
//
//   pnpm recette:init --from-volume <volume> | --empty   amorce la chaîne (snapshot 0001)
//   pnpm recette:pr <n|main> [--reset] [--no-comment]    déploie / met à jour la pile de recette
//   pnpm recette:close <n|main> [--discard] [--promote]  sortie : promotion si mergée, puis destruction
//   pnpm recette:sync                                    clôture auto. des piles dont la PR est mergée/fermée
//   pnpm recette:status                                  piles de recette en cours
//   pnpm recette:list                                    chaîne de snapshots
//   pnpm recette:use <id>                                déplace la tête (retour arrière)
//   pnpm recette:keep <id> [--unset]                     marque un jalon (exclu de la purge)
//   pnpm recette:prune [--keep N] [--dry-run]            purge les anciens dumps (manifestes conservés)
//
// La synchronisation (sync) est aussi lancée automatiquement en tête de pr, status et list :
// une PR mergée sur GitHub est promue au premier usage de l'outil sur ce poste, et une
// nouvelle recette ne part jamais d'une tête périmée. Elle vérifie aussi que les migrations
// du snapshot de tête sont celles d'origin/main (une PR mergée SANS recette qui touche aux
// migrations rend la tête périmée ; les autres PR sont sans effet sur la base de recette).
//
// Statut de commit « recette » (garde-fou de merge, job CI recette-requise) : recette:pr le
// passe à success / failure sur le commit recetté, selon les contrôles automatiques.
//
// Dépendances : git, gh, docker compose — aucun package npm.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalStorage } from './storage-local.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(here, '..', '..');
const RECETTE_DIR = process.env.RECETTE_DIR
  ? resolve(process.env.RECETTE_DIR)
  : join(REPO, '.recette');
const STACKS_DIR = join(RECETTE_DIR, 'stacks');
const WORKTREES_DIR = join(RECETTE_DIR, 'worktrees');
const COMPOSE_FILE = join(here, 'docker-compose.recette.yml');
const MIGRATIONS_REL = 'api/prisma/migrations';
const VERIFY_REL = 'api/prisma/verify';
const DEFAULT_KEEP = 10;
const DUMP_ALERT_BYTES = 50 * 1024 * 1024;
const PORT_RANGE_START = 18080;

const storage = createLocalStorage(RECETTE_DIR);

// ───────────────────────────── utilitaires ─────────────────────────────

class RecetteError extends Error {}

function fail(message) {
  throw new RecetteError(message);
}

function log(message) {
  process.stdout.write(`${message}\n`);
}

function step(message) {
  log(`\n▶ ${message}`);
}

/** Exécute une commande ; lève si elle échoue (sauf allowFail). */
function run(cmd, args, { env, cwd = REPO, allowFail = false, live = false, binary = false } = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    env: env ?? process.env,
    encoding: binary ? 'buffer' : 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    stdio: live ? 'inherit' : 'pipe',
  });
  if (res.error) fail(`Impossible de lancer ${cmd} : ${res.error.message}`);
  const out = { status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
  if (out.status !== 0 && !allowFail) {
    const detail = live ? '' : `\n${String(out.stderr || out.stdout).trim()}`;
    fail(`Échec : ${cmd} ${args.join(' ')} (code ${out.status})${detail}`);
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--') && ['from-volume', 'keep'].includes(key)) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

// ───────────────────────────── piles (stacks) ─────────────────────────────

function stackName(ref) {
  if (ref === 'main') return 'main';
  if (!/^\d+$/.test(ref ?? '')) fail('Préciser un numéro de PR ou « main ».');
  return `pr-${ref}`;
}

function stackFile(stack) {
  return join(STACKS_DIR, `${stack}.json`);
}

function readStack(stack) {
  return existsSync(stackFile(stack)) ? JSON.parse(readFileSync(stackFile(stack), 'utf8')) : null;
}

function writeStack(state) {
  mkdirSync(STACKS_DIR, { recursive: true });
  writeFileSync(stackFile(state.stack), `${JSON.stringify(state, null, 2)}\n`);
}

function allStacks() {
  if (!existsSync(STACKS_DIR)) return [];
  return readdirSync(STACKS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(STACKS_DIR, f), 'utf8')));
}

function composeEnv(state) {
  return {
    ...process.env,
    RECETTE_SRC: state.worktree,
    RECETTE_WEB_PORT: String(state.ports.web),
    RECETTE_API_PORT: String(state.ports.api),
  };
}

function compose(state, args, opts = {}) {
  return run('docker', ['compose', '-p', `ea-${state.stack}`, '-f', COMPOSE_FILE, ...args], {
    ...opts,
    env: composeEnv(state),
  });
}

/** Requête SQL dans la base de la pile ; renvoie les lignes (colonnes séparées par \t). */
function psql(state, sql) {
  const { stdout } = compose(state, [
    'exec',
    '-T',
    'db',
    'psql',
    '-U',
    'postgres',
    '-d',
    'referentiel',
    '-At',
    '-F',
    '\t',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    sql,
  ]);
  return stdout
    .split('\n')
    .filter((l) => l.length > 0)
    .map((l) => l.split('\t'));
}

function isPortFree(port) {
  return new Promise((ok) => {
    const srv = createServer();
    srv.once('error', () => ok(false));
    srv.listen(port, '127.0.0.1', () => srv.close(() => ok(true)));
  });
}

async function allocatePorts() {
  const taken = new Set(allStacks().flatMap((s) => [s.ports.web, s.ports.api]));
  const free = [];
  for (let p = PORT_RANGE_START; free.length < 2 && p < PORT_RANGE_START + 1000; p++) {
    if (!taken.has(p) && (await isPortFree(p))) free.push(p);
  }
  if (free.length < 2) fail('Aucun port libre dans la plage de recette.');
  return { web: free[0], api: free[1] };
}

// ───────────────────────────── base de données ─────────────────────────────

function rowCounts(state) {
  const tables = psql(
    state,
    "select table_name from information_schema.tables where table_schema = 'public' " +
      "and table_type = 'BASE TABLE' and table_name <> '_prisma_migrations' order by 1",
  ).map(([t]) => t);
  if (tables.length === 0) return {};
  const sql = tables
    .map((t) => `select '${t}', count(*) from "${t.replaceAll('"', '""')}"`)
    .join(' union all ');
  return Object.fromEntries(psql(state, sql).map(([t, n]) => [t, Number(n)]));
}

function appliedMigrations(state) {
  const [[exists]] = psql(state, "select to_regclass('public._prisma_migrations') is not null");
  if (exists !== 't') return [];
  return psql(
    state,
    'select migration_name, checksum, finished_at is not null, rolled_back_at is not null ' +
      'from _prisma_migrations order by migration_name',
  ).map(([name, checksum, finished, rolledBack]) => ({
    name,
    checksum,
    finished: finished === 't',
    rolledBack: rolledBack === 't',
  }));
}

function postgresVersion(state) {
  return psql(state, 'show server_version')[0][0];
}

async function waitDb(state) {
  for (let i = 0; i < 60; i++) {
    const r = compose(
      state,
      ['exec', '-T', 'db', 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'referentiel'],
      {
        allowFail: true,
      },
    );
    if (r.status === 0) return;
    await sleep(1000);
  }
  fail('La base de recette ne répond pas.');
}

function restoreSnapshot(state, snapshotId) {
  const dump = storage.dumpPath(snapshotId);
  compose(state, ['cp', dump, 'db:/tmp/start.dump']);
  compose(state, [
    'exec',
    '-T',
    'db',
    'pg_restore',
    '-U',
    'postgres',
    '-d',
    'referentiel',
    '--no-owner',
    '--no-acl',
    '--exit-on-error',
    '/tmp/start.dump',
  ]);
}

function dumpStack(state, localPath) {
  compose(state, [
    'exec',
    '-T',
    'db',
    'pg_dump',
    '-U',
    'postgres',
    '-d',
    'referentiel',
    '-Fc',
    '--no-owner',
    '--no-acl',
    '-f',
    '/tmp/out.dump',
  ]);
  compose(state, ['cp', 'db:/tmp/out.dump', localPath]);
}

// ───────────────────────────── code (git / gh) ─────────────────────────────

function ghPr(number) {
  const { stdout } = run('gh', [
    'pr',
    'view',
    String(number),
    '--json',
    'number,title,state,headRefOid,mergeCommit,mergedAt,url',
  ]);
  return JSON.parse(stdout);
}

/** Résout le commit à recetter et l'importe localement. */
function resolveCode(stack, ref) {
  if (stack === 'main') {
    run('git', ['fetch', '--quiet', 'origin', 'main']);
    const sha = run('git', ['rev-parse', 'origin/main']).stdout.trim();
    return { sha, pr: null, title: 'main', url: null };
  }
  const pr = ghPr(ref);
  run('git', ['fetch', '--quiet', 'origin', `pull/${pr.number}/head`]);
  return { sha: pr.headRefOid, pr: pr.number, title: pr.title, url: pr.url, state: pr.state };
}

function syncWorktree(state, sha) {
  if (!existsSync(state.worktree)) {
    mkdirSync(WORKTREES_DIR, { recursive: true });
    run('git', ['worktree', 'add', '--detach', state.worktree, sha]);
  } else {
    run('git', ['-C', state.worktree, 'checkout', '--quiet', '--detach', '--force', sha]);
  }
}

/** Migrations présentes dans le worktree : nom → checksum (sha256 du migration.sql, comme Prisma). */
function migrationsInWorktree(worktree) {
  const dir = join(worktree, MIGRATIONS_REL);
  if (!existsSync(dir)) return new Map();
  return new Map(
    readdirSync(dir)
      .filter((d) => existsSync(join(dir, d, 'migration.sql')))
      .sort()
      .map((d) => [d, sha256(readFileSync(join(dir, d, 'migration.sql')))]),
  );
}

/** Migrations présentes dans un commit git : nom → checksum. */
function migrationsInCommit(sha) {
  const { stdout } = run('git', ['ls-tree', '--name-only', `${sha}:${MIGRATIONS_REL}`], {
    allowFail: true,
  });
  const names = stdout.split('\n').filter((n) => n && !n.includes('.'));
  return new Map(
    names
      .map((n) => {
        const r = run('git', ['show', `${sha}:${MIGRATIONS_REL}/${n}/migration.sql`], {
          allowFail: true,
          binary: true,
        });
        return r.status === 0 ? [n, sha256(r.stdout)] : null;
      })
      .filter(Boolean)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** Compare les migrations appliquées à la base et celles du code. */
function compareMigrations(applied, files) {
  const modified = [];
  const missing = [];
  for (const m of applied) {
    if (!files.has(m.name)) missing.push(m.name);
    else if (files.get(m.name) !== m.checksum) modified.push(m.name);
  }
  const appliedNames = new Set(applied.map((m) => m.name));
  const pending = [...files.keys()].filter((n) => !appliedNames.has(n));
  return { modified, missing, pending };
}

// ───────────────────────────── contrôles ─────────────────────────────

function prismaInApi(state, args) {
  return compose(
    state,
    ['run', '--rm', '--no-deps', '-T', 'api', 'pnpm', 'exec', 'prisma', ...args],
    {
      allowFail: true,
    },
  );
}

function tail(text, lines = 25) {
  return String(text).trim().split('\n').slice(-lines).join('\n');
}

/** Requêtes de vérification d'une migration : chacune doit renvoyer 0 ligne. */
function verifyQueries(worktree, migration) {
  const file = join(worktree, VERIFY_REL, `${migration}.sql`);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split(/;\s*(?:\r?\n|$)/)
    .map((chunk) => {
      const lines = chunk.split(/\r?\n/);
      const label =
        lines.findLast((l) => l.trim().startsWith('--'))?.replace(/^\s*--\s*/, '') ?? '';
      const sql = lines
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n')
        .trim();
      return sql ? { migration, label: label || sql.slice(0, 60), sql } : null;
    })
    .filter(Boolean);
}

async function smoke(state) {
  const api = `http://localhost:${state.ports.api}/graphql`;
  const web = `http://localhost:${state.ports.web}/`;
  let apiOk = false;
  for (let i = 0; i < 90 && !apiOk; i++) {
    try {
      const r = await fetch(api, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: '{ __typename }' }),
      });
      apiOk = r.ok;
    } catch {
      // API pas encore démarrée
    }
    if (!apiOk) await sleep(2000);
  }
  const webOk = await fetch(web).then(
    (r) => r.ok,
    () => false,
  );
  return { apiOk, webOk };
}

// ───────────────────────────── rapport ─────────────────────────────

function icon(ok) {
  return ok === null ? '➖' : ok ? '✅' : '❌';
}

function buildReport(state, run_) {
  const head = state.pr ? `PR #${state.pr} · ${state.title}` : 'main';
  const allOk = run_.checks.every((c) => c.ok !== false);
  const start = storage.getManifest(state.startSnapshot);
  const lines = [
    `### 🧪 Recette — ${head}`,
    '',
    `**${allOk ? '✅ Contrôles automatiques OK' : '❌ Contrôles automatiques en échec'}**${allOk ? ' — prête pour la recette manuelle.' : ''}`,
    '',
    `- Commit recetté : \`${run_.sha.slice(0, 7)}\``,
    `- Mode : **${run_.mode}**`,
    `- Snapshot de départ : \`${start.id}\` (${start.createdAt.slice(0, 10)}, ${describeSource(start)})`,
    `- URL (poste local du porteur) : http://localhost:${state.ports.web} — API http://localhost:${state.ports.api}/graphql`,
    '',
    '#### Migrations',
    '',
    '| Migration | État |',
    '| --- | --- |',
    ...run_.migrations.map((m) => `| \`${m.name}\` | ${m.status} |`),
    '',
    '#### Contrôles',
    '',
    '| Contrôle | Résultat |',
    '| --- | --- |',
    ...run_.checks.map((c) => `| ${c.label} | ${icon(c.ok)} ${c.detail ?? ''} |`),
    '',
    '<details><summary>Comptages par table (avant → après migration, hors seed)</summary>',
    '',
    '| Table | Avant | Après |',
    '| --- | ---: | ---: |',
    ...Object.keys({ ...run_.countsBefore, ...run_.countsAfter })
      .sort()
      .map((t) => `| \`${t}\` | ${run_.countsBefore[t] ?? '—'} | ${run_.countsAfter[t] ?? '—'} |`),
    '',
    '</details>',
  ];
  if (run_.failures.length) {
    lines.push(
      '',
      '<details><summary>Détails des échecs</summary>',
      '',
      '```',
      ...run_.failures,
      '```',
      '',
      '</details>',
    );
  }
  lines.push('', `_Généré par \`pnpm recette:pr ${state.pr ?? 'main'}\` — ADR 0016._`);
  return lines.join('\n');
}

function describeSource(m) {
  const s = m.source ?? {};
  if (s.kind === 'init')
    return s.fromVolume ? `amorçage depuis le volume ${s.fromVolume}` : 'amorçage (base vide)';
  if (s.pr) return `PR #${s.pr}`;
  return s.kind ?? 'inconnu';
}

// ───────────────────────────── commandes ─────────────────────────────

async function cmdInit({ flags }) {
  if (storage.listSnapshots().length && !flags.force) {
    fail('La chaîne de snapshots existe déjà (--force pour en amorcer une nouvelle).');
  }
  if (!flags['from-volume'] && !flags.empty) fail('Préciser --from-volume <volume> ou --empty.');
  const name = 'ea-recette-init';
  run('docker', ['rm', '-f', name], { allowFail: true });
  const args = [
    'run',
    '-d',
    '--rm',
    '--name',
    name,
    '-e',
    'POSTGRES_PASSWORD=postgres',
    '-e',
    'POSTGRES_DB=referentiel',
  ];
  if (flags['from-volume']) {
    const vol = flags['from-volume'];
    if (run('docker', ['volume', 'inspect', vol], { allowFail: true }).status !== 0)
      fail(`Volume ${vol} introuvable.`);
    args.push('-v', `${vol}:/var/lib/postgresql/data`);
  }
  step(
    flags['from-volume'] ? `Lecture du volume ${flags['from-volume']}` : 'Création d’une base vide',
  );
  run('docker', [...args, 'postgres:17']);
  const exec = (cmd) => run('docker', ['exec', name, ...cmd]);
  const sql = (q) =>
    exec(['psql', '-U', 'postgres', '-d', 'referentiel', '-At', '-F', '\t', '-c', q])
      .stdout.split('\n')
      .filter(Boolean)
      .map((l) => l.split('\t'));
  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      ready =
        run(
          'docker',
          ['exec', name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'referentiel'],
          { allowFail: true },
        ).status === 0;
      if (!ready) await sleep(1000);
    }
    if (!ready) fail('PostgreSQL ne démarre pas.');
    const hasMig = sql("select to_regclass('public._prisma_migrations') is not null")[0][0] === 't';
    const migrations = hasMig
      ? sql(
          'select migration_name, checksum from _prisma_migrations where finished_at is not null and rolled_back_at is null order by 1',
        ).map(([n, c]) => ({ name: n, checksum: c }))
      : [];
    const tables = sql(
      "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name <> '_prisma_migrations' order by 1",
    ).map(([t]) => t);
    const counts = tables.length
      ? Object.fromEntries(
          sql(tables.map((t) => `select '${t}', count(*) from "${t}"`).join(' union all ')).map(
            ([t, n]) => [t, Number(n)],
          ),
        )
      : {};
    const pgVersion = sql('show server_version')[0][0];
    exec([
      'pg_dump',
      '-U',
      'postgres',
      '-d',
      'referentiel',
      '-Fc',
      '--no-owner',
      '--no-acl',
      '-f',
      '/tmp/init.dump',
    ]);
    const tmp = join(tmpdir(), `recette-init-${Date.now()}.dump`);
    run('docker', ['cp', `${name}:/tmp/init.dump`, tmp]);
    const id = storage.nextId();
    const manifest = {
      id,
      parent: null,
      createdAt: new Date().toISOString(),
      source: { kind: 'init', fromVolume: flags['from-volume'] || null },
      migrations,
      rowCounts: counts,
      postgres: pgVersion,
      sizeBytes: statSync(tmp).size,
      dumpFile: `${id}-${new Date().toISOString().slice(0, 10)}-init.dump`,
      keep: true,
      dumpDeleted: false,
    };
    storage.saveSnapshot(manifest, tmp);
    rmSync(tmp, { force: true });
    storage.compareAndSetHead(storage.getHead(), id);
    log(
      `\n✅ Snapshot ${id} créé et défini comme tête (${migrations.length} migrations, ${Object.values(counts).reduce((a, b) => a + b, 0)} lignes).`,
    );
  } finally {
    run('docker', ['rm', '-f', name], { allowFail: true });
  }
}

async function cmdPr({ positional, flags }) {
  const ref = positional[0];
  const stack = stackName(ref);
  const code = resolveCode(stack, ref);
  if (code.state && code.state !== 'OPEN')
    fail(`La PR #${code.pr} est ${code.state} : rien à recetter (voir recette:close).`);

  // Une PR mergée entre-temps doit être promue AVANT qu'une nouvelle pile prenne la tête,
  // et la tête doit porter les migrations de main (sauf pour recetter main lui-même).
  const { failures: syncFailures, staleness } = await syncAll({ quiet: true });
  let state = readStack(stack);
  if (!state && syncFailures) {
    fail(
      'Une recette mergée n’a pas pu être promue (voir ci-dessus) : la tête est périmée, ' +
        'une nouvelle recette en partirait. Régler ce point d’abord.',
    );
  }
  if (!state && stack !== 'main' && staleness?.stale) {
    fail('Nouvelle recette refusée : elle partirait d’une tête périmée (voir ci-dessus).');
  }
  const fresh = !state || flags.reset;
  let mode;

  if (!state) {
    const head = storage.getHead();
    if (!head) fail('Aucun snapshot de tête : lancer d’abord `pnpm recette:init`.');
    state = {
      stack,
      pr: code.pr,
      title: code.title,
      url: code.url,
      startSnapshot: head,
      worktree: join(WORKTREES_DIR, stack),
      ports: await allocatePorts(),
      createdAt: new Date().toISOString(),
      runs: [],
    };
    mode = `initial (depuis le snapshot ${head})`;
  } else {
    mode = flags.reset
      ? `reset (retour au snapshot de départ ${state.startSnapshot})`
      : 'cumulatif (base de la PR conservée)';
  }
  state.title = code.title;

  step(`Code : ${stack} @ ${code.sha.slice(0, 7)}`);
  syncWorktree(state, code.sha);
  writeStack(state);

  if (fresh) {
    step(`Base : restauration du snapshot ${state.startSnapshot}`);
    compose(state, ['down', '-v', '--remove-orphans'], { allowFail: true });
    compose(state, ['up', '-d', 'db']);
    await waitDb(state);
    restoreSnapshot(state, state.startSnapshot);
  } else {
    compose(state, ['up', '-d', 'db']);
    await waitDb(state);
  }

  // Analyse des migrations avant toute action.
  const files = migrationsInWorktree(state.worktree);
  const appliedBefore = appliedMigrations(state);
  const cmp = compareMigrations(appliedBefore, files);
  if (cmp.modified.length || cmp.missing.length) {
    const startNames = new Set(
      storage.getManifest(state.startSnapshot).migrations.map((m) => m.name),
    );
    const touchesMerged = [...cmp.modified, ...cmp.missing].filter((n) => startNames.has(n));
    if (touchesMerged.length) {
      fail(
        `La PR modifie ou supprime des migrations déjà présentes dans le snapshot de départ (donc déjà mergées) : ${touchesMerged.join(', ')}.\n` +
          'Les migrations sont forward-only : écrire une nouvelle migration.',
      );
    }
    fail(
      `Des migrations déjà appliquées à la base de la PR ont été modifiées ou supprimées : ${[...cmp.modified, ...cmp.missing].join(', ')}.\n` +
        'Le mode cumulatif est impossible : relancer avec --reset.',
    );
  }
  const broken = appliedBefore.filter((m) => !m.finished || m.rolledBack).map((m) => m.name);
  if (!fresh && broken.length) {
    fail(
      `La base de la PR est dans un état partiel (migration en échec lors d’une exécution précédente : ${broken.join(', ')}).\n` +
        'Relancer avec --reset pour repartir du snapshot de départ.',
    );
  }
  if (!fresh && cmp.pending.length) {
    log(
      `ℹ Nouvelles migrations en mode cumulatif : ${cmp.pending.join(', ')} (--reset possible pour repartir du snapshot de départ).`,
    );
  }

  const countsBefore = rowCounts(state);

  step('Build des images (api, web)');
  compose(state, ['build', 'api', 'web'], { live: true });
  // Arrête api/web d'une exécution précédente : les contrôles se font hors seed.
  compose(state, ['rm', '-sf', 'api', 'web'], { allowFail: true });

  const checks = [];
  const failures = [];

  step('Migrations : prisma migrate deploy');
  const deploy = prismaInApi(state, ['migrate', 'deploy']);
  checks.push({ label: '`prisma migrate deploy`', ok: deploy.status === 0 });
  if (deploy.status !== 0)
    failures.push('--- migrate deploy ---', tail(deploy.stdout + deploy.stderr));

  const st = prismaInApi(state, ['migrate', 'status']);
  checks.push({
    label: '`prisma migrate status` (tout appliqué, aucun échec)',
    ok: st.status === 0,
  });
  if (st.status !== 0) failures.push('--- migrate status ---', tail(st.stdout + st.stderr));

  const diff = prismaInApi(state, [
    'migrate',
    'diff',
    '--from-config-datasource',
    '--to-schema',
    'prisma/schema.prisma',
    '--exit-code',
  ]);
  checks.push({
    label: 'Dérive de schéma (`migrate diff` base ↔ `schema.prisma`)',
    ok: diff.status === 0,
    detail: diff.status === 0 ? 'aucune' : diff.status === 2 ? 'écart détecté' : 'erreur',
  });
  if (diff.status !== 0) failures.push('--- migrate diff ---', tail(diff.stdout + diff.stderr));

  const countsAfter = rowCounts(state);
  const losses = Object.entries(countsBefore)
    .filter(([t, n]) => (countsAfter[t] ?? -1) < n)
    .map(([t, n]) => `${t} : ${n} → ${countsAfter[t] ?? 'table disparue'}`);
  checks.push({
    label: 'Aucune perte de lignes',
    ok: losses.length === 0,
    detail: losses.join(' ; '),
  });
  if (losses.length) failures.push('--- pertes de lignes ---', ...losses);

  const appliedAfter = appliedMigrations(state);
  const newlyApplied = appliedAfter
    .filter((m) => m.finished && !m.rolledBack)
    .filter((m) => !appliedBefore.some((b) => b.name === m.name))
    .map((m) => m.name);
  const queries = newlyApplied.flatMap((m) => verifyQueries(state.worktree, m));
  if (queries.length === 0) {
    checks.push({
      label: 'Contrôles métier (`api/prisma/verify/*.sql`)',
      ok: null,
      detail: newlyApplied.length
        ? 'aucun fichier de contrôle pour les migrations appliquées'
        : 'aucune migration appliquée',
    });
  }
  for (const q of queries) {
    const r = compose(
      state,
      [
        'exec',
        '-T',
        'db',
        'psql',
        '-U',
        'postgres',
        '-d',
        'referentiel',
        '-At',
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        `select count(*) from (${q.sql}) as v`,
      ],
      { allowFail: true },
    );
    const n = r.status === 0 ? Number(r.stdout.trim()) : NaN;
    checks.push({
      label: `Contrôle \`${q.migration}\` : ${q.label}`,
      ok: n === 0,
      detail: r.status === 0 ? `${n} ligne(s) en anomalie` : 'erreur SQL',
    });
    if (n !== 0)
      failures.push(`--- verify ${q.migration} ---`, q.sql, tail(r.stderr || `${n} ligne(s)`));
  }

  const migrationsOk = checks.every((c) => c.ok !== false);
  if (migrationsOk) {
    step('Démarrage de l’API (seed) et du front');
    compose(state, ['up', '-d', 'api', 'web']);
    const smokeRes = await smoke(state);
    checks.push({ label: 'Fumée : API GraphQL répond', ok: smokeRes.apiOk });
    checks.push({ label: 'Fumée : front servi', ok: smokeRes.webOk });
    if (!smokeRes.apiOk)
      failures.push(
        '--- logs api ---',
        tail(compose(state, ['logs', 'api'], { allowFail: true }).stdout, 40),
      );
  } else {
    checks.push({
      label: 'Démarrage API / front',
      ok: null,
      detail: 'non lancé (contrôles de migration en échec)',
    });
  }

  const startNames = new Set(
    storage.getManifest(state.startSnapshot).migrations.map((m) => m.name),
  );
  const runRecord = {
    at: new Date().toISOString(),
    sha: code.sha,
    mode,
    ok: checks.every((c) => c.ok !== false),
    migrations: [
      ...appliedAfter.map((m) => ({
        name: m.name,
        status:
          !m.finished || m.rolledBack
            ? '❌ en échec'
            : newlyApplied.includes(m.name)
              ? '🆕 appliquée lors de cette exécution'
              : startNames.has(m.name)
                ? 'déjà dans le snapshot de départ'
                : 'appliquée lors d’une exécution précédente de la PR',
      })),
      ...[...files.keys()]
        .filter((n) => !appliedAfter.some((m) => m.name === n))
        .map((name) => ({ name, status: '⏸ non appliquée' })),
    ],
    checks,
    failures,
    countsBefore,
    countsAfter,
  };
  if (flags.reset) state.runs = [];
  state.runs.push({ at: runRecord.at, sha: runRecord.sha, mode, ok: runRecord.ok, newlyApplied });
  state.deployedSha = code.sha;
  writeStack(state);

  const report = buildReport(state, runRecord);
  const reportFile = join(STACKS_DIR, `${stack}-report.md`);
  writeFileSync(reportFile, `${report}\n`);
  log(`\n${report}\n`);

  if (state.pr && !flags['no-comment']) {
    run('gh', ['pr', 'comment', String(state.pr), '--body-file', reportFile]);
    log('💬 Rapport publié en commentaire de la PR.');
  }
  if (state.pr) {
    setRecetteStatus(
      code.sha,
      runRecord.ok ? 'success' : 'failure',
      runRecord.ok
        ? `Recette déployée, contrôles OK (${mode})`
        : 'Contrôles automatiques de recette en échec',
    );
  }
  if (!runRecord.ok) {
    log('\n❌ Contrôles en échec : la pile reste en place pour investigation.');
    process.exitCode = 1;
    return;
  }
  log(`\n✅ Recette prête : http://localhost:${state.ports.web}`);
}

function teardown(state) {
  step(`Destruction de la pile ${state.stack}`);
  compose(state, ['down', '-v', '--remove-orphans', '--rmi', 'local'], { allowFail: true });
  if (existsSync(state.worktree))
    run('git', ['worktree', 'remove', '--force', state.worktree], { allowFail: true });
  run('git', ['worktree', 'prune']);
  rmSync(stackFile(state.stack), { force: true });
  rmSync(join(STACKS_DIR, `${state.stack}-report.md`), { force: true });
}

function sameMigrations(applied, expected) {
  const a = applied.filter((m) => m.finished && !m.rolledBack);
  if (a.length !== expected.size) return false;
  return a.every((m) => expected.get(m.name) === m.checksum);
}

async function promote(state, { targetSha, pr, title }) {
  const head = storage.getHead();
  if (state.startSnapshot !== head) {
    fail(
      `Promotion refusée : la PR est partie du snapshot ${state.startSnapshot}, mais la tête est maintenant ${head} ` +
        '(une autre recette a été promue entre-temps).\n' +
        'Recetter main depuis la tête : `pnpm recette:pr main`, puis `pnpm recette:close main --promote`.',
    );
  }
  compose(state, ['up', '-d', 'db']);
  await waitDb(state);
  const applied = appliedMigrations(state);
  const expected = migrationsInCommit(targetSha);
  if (!sameMigrations(applied, expected)) {
    const cmp = compareMigrations(applied, expected);
    fail(
      'Promotion refusée : les migrations de la base ne correspondent pas au commit mergé ' +
        `(modifiées : ${cmp.modified.join(', ') || '—'} ; absentes du commit : ${cmp.missing.join(', ') || '—'} ; non appliquées : ${cmp.pending.join(', ') || '—'}).\n` +
        'Refaire la recette sur le code mergé (`pnpm recette:pr main`).',
    );
  }
  const schemaChanged =
    run(
      'git',
      ['diff', '--quiet', state.deployedSha, targetSha, '--', 'api/prisma/schema.prisma'],
      { allowFail: true },
    ).status !== 0;
  if (schemaChanged) {
    fail(
      'Promotion refusée : `schema.prisma` a changé entre le commit recetté et le commit mergé. Refaire la recette.',
    );
  }
  const diff = prismaInApi(state, [
    'migrate',
    'diff',
    '--from-config-datasource',
    '--to-schema',
    'prisma/schema.prisma',
    '--exit-code',
  ]);
  if (diff.status !== 0)
    fail(`Promotion refusée : dérive de schéma.\n${tail(diff.stdout + diff.stderr)}`);

  step('Snapshot de la base de recette');
  const tmp = join(tmpdir(), `recette-${state.stack}-${Date.now()}.dump`);
  dumpStack(state, tmp);
  const id = storage.nextId();
  const size = statSync(tmp).size;
  const lastRun = state.runs.at(-1);
  const manifest = {
    id,
    parent: state.startSnapshot,
    createdAt: new Date().toISOString(),
    source: {
      kind: pr ? 'pr' : 'main',
      pr,
      title,
      recettedSha: state.deployedSha,
      mergeCommit: targetSha,
    },
    migrations: applied.map((m) => ({ name: m.name, checksum: m.checksum })),
    rowCounts: rowCounts(state),
    postgres: postgresVersion(state),
    sizeBytes: size,
    dumpFile: `${id}-${new Date().toISOString().slice(0, 10)}-${pr ? `pr${pr}` : 'main'}-${targetSha.slice(0, 7)}.dump`,
    checks: lastRun ? { at: lastRun.at, ok: lastRun.ok } : null,
    keep: false,
    dumpDeleted: false,
  };
  storage.saveSnapshot(manifest, tmp);
  rmSync(tmp, { force: true });
  storage.compareAndSetHead(state.startSnapshot, id);
  log(`✅ Snapshot ${id} promu (parent ${state.startSnapshot}) : nouvelle tête de la chaîne.`);
  if (size > DUMP_ALERT_BYTES) {
    log(
      `⚠ Le dump fait ${(size / 1024 / 1024).toFixed(1)} Mo (> 50 Mo) : un corpus de recette qui grossit est un symptôme.`,
    );
  }
  return id;
}

async function cmdClose({ positional, flags }) {
  const ref = positional[0];
  const stack = stackName(ref);
  const state = readStack(stack);
  if (!state) fail(`Aucune pile de recette ${stack}.`);

  if (stack !== 'main') return closePr(state, ghPr(ref), { discard: Boolean(flags.discard) });

  if (flags.promote) {
    run('git', ['fetch', '--quiet', 'origin', 'main']);
    const sha = run('git', ['rev-parse', 'origin/main']).stdout.trim();
    if (sha !== state.deployedSha)
      fail('main a avancé depuis la recette : relancer `pnpm recette:pr main`.');
    await promote(state, { targetSha: sha, pr: null, title: 'main' });
  }
  teardown(state);
}

/** Sortie de recette d'une PR selon son état : promotion si mergée, puis destruction de la pile. */
async function closePr(state, pr, { discard = false } = {}) {
  if (pr.state === 'MERGED' && !discard) {
    const id = await promote(state, {
      targetSha: pr.mergeCommit.oid,
      pr: pr.number,
      title: pr.title,
    });
    run(
      'gh',
      [
        'pr',
        'comment',
        String(pr.number),
        '--body',
        `🧪 Recette clôturée : base promue en snapshot \`${id}\` (parent \`${state.startSnapshot}\`) — point de départ des prochaines recettes (ADR 0016).`,
      ],
      { allowFail: true },
    );
  } else if (pr.state === 'OPEN' && !discard) {
    fail(
      `La PR #${pr.number} est encore ouverte : la merger avant de clôturer, ou --discard pour abandonner cette recette.`,
    );
  } else {
    log(`Recette abandonnée (PR ${pr.state}) : la tête reste ${storage.getHead()}.`);
  }
  teardown(state);
}

/**
 * Réconciliation avec GitHub : clôture les piles dont la PR est mergée (promotion) ou
 * fermée sans merge (abandon), dans l'ordre des merges. Une promotion refusée n'arrête
 * pas les autres et laisse sa pile en place pour analyse. Retourne le nombre d'échecs.
 */
async function syncStacks({ quiet = false } = {}) {
  const pending = allStacks()
    .filter((s) => s.pr != null)
    .map((state) => ({ state, pr: ghPr(state.pr) }))
    .filter(({ pr }) => pr.state !== 'OPEN')
    .sort((a, b) => String(a.pr.mergedAt ?? '').localeCompare(String(b.pr.mergedAt ?? '')));
  if (!pending.length) {
    if (!quiet) log('Aucune recette à clôturer.');
    return 0;
  }
  let failures = 0;
  for (const { state, pr } of pending) {
    step(`Clôture automatique : PR #${pr.number} ${pr.state === 'MERGED' ? 'mergée' : 'fermée'}`);
    try {
      await closePr(state, pr);
    } catch (err) {
      if (!(err instanceof RecetteError)) throw err;
      failures += 1;
      log(`⚠ PR #${pr.number} non clôturée, pile conservée :
${err.message}`);
    }
  }
  return failures;
}

/**
 * La tête de la chaîne est-elle à jour de main ? Compare les migrations (nom + checksum)
 * du snapshot de tête à celles d'origin/main. Une PR mergée sans recette et sans
 * migration ne change rien : la base de recette reste valable pour le code de main.
 */
function headStaleness() {
  const head = storage.getHead();
  if (!head) return null;
  run('git', ['fetch', '--quiet', 'origin', 'main']);
  const mainSha = run('git', ['rev-parse', 'origin/main']).stdout.trim();
  const inMain = migrationsInCommit(mainSha);
  const inHead = new Map(storage.getManifest(head).migrations.map((m) => [m.name, m.checksum]));
  const absentFromHead = [...inMain.keys()].filter((n) => !inHead.has(n));
  const absentFromMain = [...inHead.keys()].filter((n) => !inMain.has(n));
  const modified = [...inHead.keys()].filter(
    (n) => inMain.has(n) && inMain.get(n) !== inHead.get(n),
  );
  const stale = absentFromHead.length + absentFromMain.length + modified.length > 0;
  return { head, mainSha, stale, absentFromHead, absentFromMain, modified };
}

function stalenessMessage(s) {
  const parts = [
    s.absentFromHead.length &&
      `migrations de main absentes de la tête : ${s.absentFromHead.join(', ')}`,
    s.absentFromMain.length &&
      `migrations de la tête absentes de main : ${s.absentFromMain.join(', ')}`,
    s.modified.length && `migrations modifiées : ${s.modified.join(', ')}`,
  ].filter(Boolean);
  return (
    `La tête ${s.head} n'est pas à jour de main (${s.mainSha.slice(0, 7)}) — ${parts.join(' ; ')}.
` +
    'Une PR a sans doute été mergée sans recette. Mettre la tête à jour : ' +
    '`pnpm recette:pr main`, recette manuelle, puis `pnpm recette:close main --promote`.'
  );
}

/** Synchronisation complète : clôture des PR mergées/fermées, puis fraîcheur de la tête. */
async function syncAll({ quiet = false } = {}) {
  const failures = await syncStacks({ quiet });
  const staleness = headStaleness();
  if (staleness?.stale)
    log(`
⚠ ${stalenessMessage(staleness)}`);
  else if (staleness && !quiet) log(`Tête ${staleness.head} à jour des migrations de main.`);
  return { failures, staleness };
}

async function cmdSync() {
  const { failures } = await syncAll();
  if (failures) fail(`${failures} recette(s) non clôturée(s) : voir ci-dessus.`);
}

/** Statut de commit « recette » sur GitHub (lu par le job CI recette-requise). */
function setRecetteStatus(sha, state, description) {
  const r = run(
    'gh',
    [
      'api',
      '--method',
      'POST',
      `repos/{owner}/{repo}/statuses/${sha}`,
      '-f',
      `state=${state}`,
      '-f',
      'context=recette',
      '-f',
      `description=${description.slice(0, 140)}`,
    ],
    { allowFail: true },
  );
  if (r.status !== 0) log(`⚠ Statut « recette » non publié : ${tail(r.stderr, 3)}`);
}

async function cmdStatus() {
  await syncAll({ quiet: true });
  const stacks = allStacks();
  if (!stacks.length) return log('Aucune pile de recette en cours.');
  for (const s of stacks) {
    const last = s.runs.at(-1);
    log(
      `${s.stack.padEnd(8)} ${s.title ?? ''}\n  http://localhost:${s.ports.web}  départ ${s.startSnapshot}  ` +
        `commit ${s.deployedSha?.slice(0, 7) ?? '—'}  dernier run ${last ? `${last.at.slice(0, 16)} ${last.ok ? '✅' : '❌'}` : '—'}`,
    );
  }
}

async function cmdList() {
  await syncAll({ quiet: true });
  const head = storage.getHead();
  const snaps = storage.listSnapshots();
  if (!snaps.length) return log('Chaîne vide : `pnpm recette:init`.');
  for (const m of snaps) {
    const flags = [
      m.id === head ? 'TÊTE' : '',
      m.keep ? 'jalon' : '',
      m.dumpDeleted ? 'dump purgé' : '',
    ]
      .filter(Boolean)
      .join(', ');
    log(
      `${m.id}  ${m.createdAt.slice(0, 10)}  ${describeSource(m).padEnd(40)} parent ${m.parent ?? '—'}  ` +
        `${m.migrations.length} migr.  ${(m.sizeBytes / 1024).toFixed(0)} Ko${flags ? `  [${flags}]` : ''}`,
    );
  }
}

function cmdUse({ positional }) {
  const id = positional[0];
  storage.dumpPath(id); // existe et non purgé
  const head = storage.getHead();
  storage.compareAndSetHead(head, id);
  log(`Tête déplacée : ${head} → ${id}. Les piles déjà en cours gardent leur snapshot de départ.`);
}

function cmdKeep({ positional, flags }) {
  const m = storage.updateManifest(positional[0], { keep: !flags.unset });
  log(`Snapshot ${m.id} : ${m.keep ? 'marqué comme jalon (exclu de la purge)' : 'jalon retiré'}.`);
}

function cmdPrune({ flags }) {
  const keepN = flags.keep ? Number(flags.keep) : DEFAULT_KEEP;
  const head = storage.getHead();
  const inUse = new Set(allStacks().map((s) => s.startSnapshot));
  const snaps = storage.listSnapshots().filter((m) => !m.dumpDeleted);
  const recent = new Set(snaps.slice(-keepN).map((m) => m.id));
  const victims = snaps.filter(
    (m) => !recent.has(m.id) && !m.keep && m.id !== head && !inUse.has(m.id),
  );
  if (!victims.length) return log('Rien à purger.');
  for (const m of victims) {
    if (flags['dry-run']) log(`(simulation) purgerait le dump ${m.id}`);
    else {
      storage.deleteDump(m.id);
      log(`Dump ${m.id} purgé (manifeste conservé).`);
    }
  }
}

const COMMANDS = {
  init: cmdInit,
  pr: cmdPr,
  close: cmdClose,
  sync: cmdSync,
  status: cmdStatus,
  list: cmdList,
  use: cmdUse,
  keep: cmdKeep,
  prune: cmdPrune,
};

const [command, ...rest] = process.argv.slice(2);
const handler = COMMANDS[command];
if (!handler) {
  log(
    `Commandes : ${Object.keys(COMMANDS).join(', ')} (voir l'en-tête de tools/recette/recette.mjs).`,
  );
  process.exit(command ? 1 : 0);
}
try {
  await handler(parseArgs(rest));
} catch (err) {
  if (err instanceof RecetteError) {
    process.stderr.write(`\n❌ ${err.message}\n`);
    process.exit(1);
  }
  throw err;
}
