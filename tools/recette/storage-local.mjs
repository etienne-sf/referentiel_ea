// Stockage local de la chaîne de snapshots du corpus de recette (ADR 0016).
//
// Interface (à réimplémenter à l'identique pour le stockage partagé, phase 2) :
//   getHead() → id | null
//   compareAndSetHead(expected, next) → lève si la tête n'est plus `expected`
//   listSnapshots() → manifestes triés par id croissant
//   getManifest(id) → manifeste
//   nextId() → prochain id libre ('0001', '0002'…)
//   saveSnapshot(manifest, dumpSourcePath) → copie le dump + écrit le manifeste
//   dumpPath(id) → chemin local du dump (téléchargement en phase 2)
//   updateManifest(id, patch)
//   deleteDump(id) → supprime le dump, conserve le manifeste (filiation)
//
// Arborescence :
//   <racine>/HEAD                       id du snapshot de tête
//   <racine>/snapshots/<id>.json        manifeste
//   <racine>/snapshots/<id>-<…>.dump    dump pg_dump -Fc
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

export function createLocalStorage(root) {
  const snapshotsDir = join(root, 'snapshots');
  const headFile = join(root, 'HEAD');

  function writeAtomic(path, content) {
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, content);
    renameSync(tmp, path);
  }

  function manifestPath(id) {
    return join(snapshotsDir, `${id}.json`);
  }

  function getManifest(id) {
    const path = manifestPath(id);
    if (!existsSync(path)) throw new Error(`Snapshot ${id} introuvable.`);
    return JSON.parse(readFileSync(path, 'utf8'));
  }

  function listSnapshots() {
    if (!existsSync(snapshotsDir)) return [];
    return readdirSync(snapshotsDir)
      .filter((f) => /^\d{4}\.json$/.test(f))
      .sort()
      .map((f) => getManifest(f.slice(0, 4)));
  }

  return {
    root,

    getHead() {
      if (!existsSync(headFile)) return null;
      const id = readFileSync(headFile, 'utf8').trim();
      return id || null;
    },

    // Local : pas atomique entre processus (limite assumée, ADR 0016).
    compareAndSetHead(expected, next) {
      const current = this.getHead();
      if (current !== expected) {
        throw new Error(
          `La tête a changé (attendue : ${expected ?? 'aucune'}, actuelle : ${current ?? 'aucune'}).`,
        );
      }
      getManifest(next); // le snapshot cible doit exister
      mkdirSync(root, { recursive: true });
      writeAtomic(headFile, `${next}\n`);
    },

    listSnapshots,
    getManifest,

    nextId() {
      const ids = listSnapshots().map((m) => Number(m.id));
      const next = (ids.length ? Math.max(...ids) : 0) + 1;
      return String(next).padStart(4, '0');
    },

    saveSnapshot(manifest, dumpSourcePath) {
      mkdirSync(snapshotsDir, { recursive: true });
      if (existsSync(manifestPath(manifest.id))) {
        throw new Error(`Le snapshot ${manifest.id} existe déjà.`);
      }
      copyFileSync(dumpSourcePath, join(snapshotsDir, manifest.dumpFile));
      writeAtomic(manifestPath(manifest.id), `${JSON.stringify(manifest, null, 2)}\n`);
    },

    dumpPath(id) {
      const m = getManifest(id);
      if (m.dumpDeleted) {
        throw new Error(`Le dump du snapshot ${id} a été purgé (seul le manifeste subsiste).`);
      }
      return join(snapshotsDir, m.dumpFile);
    },

    updateManifest(id, patch) {
      const m = { ...getManifest(id), ...patch };
      writeAtomic(manifestPath(id), `${JSON.stringify(m, null, 2)}\n`);
      return m;
    },

    deleteDump(id) {
      const m = getManifest(id);
      rmSync(join(snapshotsDir, m.dumpFile), { force: true });
      return this.updateManifest(id, { dumpDeleted: true });
    },
  };
}
