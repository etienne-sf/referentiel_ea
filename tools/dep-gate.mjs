#!/usr/bin/env node
// Gate de gouvernance des dépendances (ADR 0004).
// Hook Claude Code `PreToolUse` : bloque l'installation d'un package npm
// inexistant (hallucination / slopsquatting), trop récent (cooldown) ou sans réputation.
// Entrée : payload PreToolUse en JSON sur stdin. Sortie : décision JSON (deny) ou rien (allow).
import { readFileSync } from 'node:fs';
import { dirname, join, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const COOLDOWN_DAYS = 15;
const MIN_WEEKLY_DOWNLOADS = 100;
const NET_TIMEOUT_MS = 8000;

const here = dirname(fileURLToPath(import.meta.url));

/** Laisse passer la commande (allow par défaut : exit 0 sans sortie). */
function allow() {
  process.exit(0);
}

/** Bloque la commande avec une raison lisible. */
function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

/** Lit l'allowlist optionnelle (packages dispensés de contrôle). */
function readAllowlist() {
  try {
    const raw = readFileSync(join(here, 'dep-allowlist.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

/** Extrait les noms de packages d'une commande d'installation, ou null si ce n'en est pas une. */
function extractPackages(command) {
  if (!command || typeof command !== 'string') return null;
  // Découpe grossière en tokens (suffisant : on ne valide pas, on détecte).
  const tokens = command
    .replace(/[()&|;]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const managers = new Set(['pnpm', 'npm', 'yarn', 'bun']);
  const addVerbs = new Set(['add', 'install', 'i']);

  // Cherche un gestionnaire suivi (éventuellement après `corepack`/flags) d'un verbe d'ajout.
  let pmIdx = -1;
  for (let k = 0; k < tokens.length; k++) {
    const base = tokens[k].split(/[\\/]/).pop(); // gère chemins type C:\...\pnpm
    if (managers.has(base) || managers.has(base.replace(/@.*/, ''))) {
      pmIdx = k;
      break;
    }
  }
  if (pmIdx === -1) return null;

  // Trouve le verbe d'ajout après le gestionnaire.
  let verbIdx = -1;
  for (let k = pmIdx + 1; k < tokens.length; k++) {
    if (addVerbs.has(tokens[k])) {
      verbIdx = k;
      break;
    }
    if (!tokens[k].startsWith('-')) break; // un autre sous-commande : pas un add
  }
  if (verbIdx === -1) return null;

  const rest = tokens.slice(verbIdx + 1);
  const pkgs = [];
  for (const tok of rest) {
    if (tok.startsWith('-')) continue; // flags
    if (/^[./~]/.test(tok) || isAbsolute(tok)) continue; // chemins locaux
    if (/^(file|link|git|git\+|https?|github|workspace):/.test(tok)) continue; // sources non-registre
    if (tok.includes('/') && !tok.startsWith('@')) continue; // chemins / repos github (owner/repo)
    // Normalise scope@version -> nom
    let name = tok;
    if (name.startsWith('@')) {
      const slash = name.indexOf('/');
      if (slash === -1) continue;
      const at = name.indexOf('@', slash);
      name = at === -1 ? name : name.slice(0, at);
    } else {
      const at = name.indexOf('@');
      name = at === -1 ? name : name.slice(0, at);
    }
    if (name) pkgs.push(name);
  }
  // `pnpm install` sans package = depuis le lockfile (déjà vérifié) -> laisser passer.
  return pkgs;
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), NET_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) return { status: res.status, body: null };
    return { status: res.status, body: await res.json() };
  } catch {
    return { status: 0, body: null };
  } finally {
    clearTimeout(t);
  }
}

/** Vérifie un package ; renvoie un message d'échec ou null si OK. */
async function vet(name) {
  const meta = await fetchJson(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
  if (meta.status === 404) return `« ${name} » n'existe pas sur le registre npm (hallucination probable / slopsquatting).`;
  if (meta.status === 0 || !meta.body) return `« ${name} » : impossible de vérifier auprès du registre npm (réseau). Bloqué par sécurité.`;

  const created = meta.body?.time?.created;
  if (created) {
    const ageDays = (Date.now() - new Date(created).getTime()) / 86400000;
    if (ageDays < COOLDOWN_DAYS) {
      return `« ${name} » a ${Math.floor(ageDays)} j (< ${COOLDOWN_DAYS} j de cooldown) : trop récent, risque de malware fraîchement publié.`;
    }
  }

  const dl = await fetchJson(`https://api.npmjs.org/downloads/point/last-week/${name.replace('/', '%2F')}`);
  const weekly = dl.body?.downloads ?? 0;
  if (weekly < MIN_WEEKLY_DOWNLOADS) {
    return `« ${name} » : ${weekly} téléchargements/semaine (< ${MIN_WEEKLY_DOWNLOADS}) : réputation insuffisante.`;
  }
  return null;
}

async function main() {
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    allow();
  }
  let payload = {};
  try {
    payload = JSON.parse(raw || '{}');
  } catch {
    allow();
  }

  const command = payload?.tool_input?.command ?? '';
  const pkgs = extractPackages(command);
  if (pkgs === null || pkgs.length === 0) allow();

  const allowlist = readAllowlist();
  const toCheck = pkgs.filter((p) => !allowlist.has(p));
  if (toCheck.length === 0) allow();

  const results = await Promise.all(toCheck.map(vet));
  const failures = results.filter(Boolean);
  if (failures.length > 0) {
    deny(
      `Gate dépendances (ADR 0004) — installation bloquée :\n- ${failures.join('\n- ')}\n` +
        `Si un package est légitime mais bloqué, ajoute-le à tools/dep-allowlist.json après vérification manuelle.`,
    );
  }
  allow();
}

main().catch(() => allow());
