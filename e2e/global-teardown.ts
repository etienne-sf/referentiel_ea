import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export default async function globalTeardown(): Promise<void> {
  execSync('docker compose -p ea-e2e -f docker-compose.e2e.yml down -v', {
    cwd: racine,
    stdio: 'inherit',
  });
}
