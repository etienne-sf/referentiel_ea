#!/usr/bin/env node
// Contrôle CI des exceptions de sécurité au cooldown (ADR 0004).
// Chaque entrée de `minimumReleaseAgeExclude` (pnpm-workspace.yaml) doit :
//   - viser une version EXACTE (`paquet@x.y.z`) — jamais un paquet entier ;
//   - être retirée dès que cette version a passé le cooldown (sinon : exception morte).
// Aucune dépendance npm : lecture ligne à ligne du YAML + registre npm.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8').split(/\r?\n/);

const ageLine = yaml.find((l) => /^minimumReleaseAge:\s*\d+/.test(l));
const cooldownMinutes = ageLine ? Number(ageLine.split(':')[1]) : 1440;

const entries = [];
let inBlock = false;
for (const line of yaml) {
  if (/^minimumReleaseAgeExclude:/.test(line)) {
    inBlock = true;
    continue;
  }
  if (inBlock && /^\S/.test(line)) inBlock = false;
  const m = inBlock && line.match(/^\s+-\s+['"]?([^'"\s#]+)/);
  if (m) entries.push(m[1]);
}

const errors = [];
for (const entry of entries) {
  const at = entry.lastIndexOf('@');
  const name = at > 0 ? entry.slice(0, at) : entry;
  const version = at > 0 ? entry.slice(at + 1) : '';
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
    errors.push(`${entry} : une exception doit viser une version exacte (paquet@x.y.z).`);
    continue;
  }
  const res = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
  if (!res.ok) {
    errors.push(`${entry} : registre npm injoignable (${res.status}).`);
    continue;
  }
  const published = (await res.json()).time?.[version];
  if (!published) {
    errors.push(`${entry} : version introuvable sur le registre.`);
    continue;
  }
  const ageMinutes = (Date.now() - Date.parse(published)) / 60000;
  if (ageMinutes >= cooldownMinutes) {
    errors.push(
      `${entry} : publiée le ${published.slice(0, 10)}, elle a passé le cooldown → retirer l'exception.`,
    );
  } else {
    const days = Math.ceil((cooldownMinutes - ageMinutes) / 1440);
    console.log(`${entry} : exception active (cooldown atteint dans ${days} j).`);
  }
}

if (errors.length) {
  for (const e of errors) console.error(`::error::${e}`);
  process.exit(1);
}
console.log(`${entries.length} exception(s) de sécurité au cooldown : conformes.`);
