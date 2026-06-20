import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMPOSE = 'docker compose -p ea-e2e -f docker-compose.e2e.yml';

async function attendre(url: string, init: RequestInit | undefined, label: string): Promise<void> {
  const limite = Date.now() + 150_000;
  while (Date.now() < limite) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return;
    } catch {
      // pas encore prêt
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Délai dépassé en attendant ${label} (${url}).`);
}

export default async function globalSetup(): Promise<void> {
  execSync(`${COMPOSE} up -d --build`, { cwd: racine, stdio: 'inherit' });

  await attendre(
    'http://localhost:4010/graphql',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '{ applications { id } }' }),
    },
    'API',
  );
  await attendre('http://localhost:8090', undefined, 'IHM');
}
