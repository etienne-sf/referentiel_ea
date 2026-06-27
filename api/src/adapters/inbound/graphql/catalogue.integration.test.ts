import { execSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { PrismaClient } from '@prisma/client';
import { creerPrismaClient } from '../../../infrastructure/prisma.js';
import { creerServeur } from '../../../infrastructure/server.js';

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;
let yoga: ReturnType<typeof creerServeur>;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17').start();
  const url = container.getConnectionUri();
  // Applique les migrations sur la base fraîche (« migrer depuis zéro »).
  execSync('pnpm exec prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  prisma = creerPrismaClient(url);
  yoga = creerServeur(prisma);
}, 120_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await container?.stop();
});

async function executer(query: string, variables?: Record<string, unknown>) {
  const reponse = await yoga.fetch('http://localhost/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return reponse.json();
}

describe('API GraphQL du catalogue (intégration PostgreSQL)', () => {
  it('créer une application via GraphQL la rend récupérable par son identifiant', async () => {
    const creation = await executer(
      `mutation ($input: ApplicationInput!) {
         creerApplication(input: $input) { id nom statut responsableMetier }
       }`,
      { input: { nom: 'CRM commercial', responsableMetier: 'Jean Dupont', statut: 'En service' } },
    );
    expect(creation.errors).toBeUndefined();
    const id = creation.data.creerApplication.id as string;
    expect(id).toBeTruthy();

    const lecture = await executer(
      `query ($id: ID!) {
         applicationParId(id: $id) { id nom statut responsableMetier }
       }`,
      { id },
    );
    expect(lecture.data.applicationParId).toEqual({
      id,
      nom: 'CRM commercial',
      statut: 'En service',
      responsableMetier: 'Jean Dupont',
    });
  });

  it('remonte une erreur de validation GraphQL quand le nom est absent', async () => {
    const reponse = await executer(
      `mutation ($input: ApplicationInput!) { creerApplication(input: $input) { id } }`,
      { input: { nom: '   ', responsableMetier: 'Jean Dupont', statut: 'En service' } },
    );
    expect(reponse.data?.creerApplication ?? null).toBeNull();
    expect(reponse.errors?.[0]?.extensions?.code).toBe('VALIDATION');
  });

  it('modifie une application via GraphQL', async () => {
    const creation = await executer(
      `mutation ($input: ApplicationInput!) { creerApplication(input: $input) { id } }`,
      { input: { nom: 'Avant', responsableMetier: 'Jean Dupont', statut: 'En projet' } },
    );
    const id = creation.data.creerApplication.id as string;

    const maj = await executer(
      `mutation ($id: ID!, $input: ApplicationInput!) {
         modifierApplication(id: $id, input: $input) { id nom statut }
       }`,
      { id, input: { nom: 'Après', responsableMetier: 'Jean Dupont', statut: 'En service' } },
    );
    expect(maj.errors).toBeUndefined();
    expect(maj.data.modifierApplication).toEqual({ id, nom: 'Après', statut: 'En service' });
  });

  it('pagine, trie et filtre via applicationsPage (côté base)', async () => {
    for (const nom of ['ZZ-alpha', 'ZZ-beta', 'ZZ-gamma']) {
      await executer(
        `mutation ($input: ApplicationInput!) { creerApplication(input: $input) { id } }`,
        { input: { nom, responsableMetier: 'X', statut: 'En service' } },
      );
    }

    const page = await executer(
      `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
         applicationsPage(pagination: $p, sort: $s, filter: $f) { items { nom } total }
       }`,
      {
        p: { page: 1, perPage: 2 },
        s: [{ field: 'nom', order: 'DESC' }],
        f: [{ field: 'nom', operator: 'STARTS_WITH', value: 'ZZ-' }],
      },
    );

    expect(page.errors).toBeUndefined();
    expect(page.data.applicationsPage.total).toBe(3);
    expect(page.data.applicationsPage.items.map((a: { nom: string }) => a.nom)).toEqual([
      'ZZ-gamma',
      'ZZ-beta',
    ]);
  });
});
