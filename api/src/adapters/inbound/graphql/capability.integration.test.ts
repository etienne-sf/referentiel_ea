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

async function gql(query: string, variables?: Record<string, unknown>) {
  const response = await yoga.fetch('http://localhost/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return response.json();
}

describe('Capability GraphQL (intégration PostgreSQL)', () => {
  it('crée une capacité avec un number généré et la liste', async () => {
    const created = await gql(
      `mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId number name } }`,
      { i: { name: 'Order management' } },
    );
    expect(created.errors).toBeUndefined();
    expect(created.data.createCapability.number).toBe('CAP01');

    const list = await gql(`{ capabilities { name } }`);
    expect(list.data.capabilities.map((c: { name: string }) => c.name)).toContain(
      'Order management',
    );
  });

  it('une capacité liée à une application est couverte, sinon en écart', async () => {
    const cap = (
      await gql(`mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`, {
        i: { name: 'Billing' },
      })
    ).data.createCapability;

    const before = await gql(`{ gaps { sysId } }`);
    expect(before.data.gaps.map((c: { sysId: string }) => c.sysId)).toContain(cap.sysId);

    const app = (
      await gql(`mutation ($i: ApplicationInput!) { creerApplication(input: $i) { id } }`, {
        i: { nom: 'CRM', responsableMetier: 'X', statut: 'En service' },
      })
    ).data.creerApplication;

    const link = await gql(
      `mutation ($a: ID!, $c: ID!) { linkApplicationToCapability(applicationId: $a, capabilityId: $c) }`,
      { a: app.id, c: cap.sysId },
    );
    expect(link.errors).toBeUndefined();
    expect(link.data.linkApplicationToCapability).toBe(true);

    const cov = await gql(`{ coverage { capability { sysId } applicationCount } }`);
    const entry = cov.data.coverage.find(
      (e: { capability: { sysId: string } }) => e.capability.sysId === cap.sysId,
    );
    expect(entry.applicationCount).toBe(1);

    const after = await gql(`{ gaps { sysId } }`);
    expect(after.data.gaps.map((c: { sysId: string }) => c.sysId)).not.toContain(cap.sysId);
  });

  it('remonte une erreur de validation pour une capacité sans nom', async () => {
    const res = await gql(
      `mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`,
      { i: { name: '  ' } },
    );
    expect(res.errors?.[0]?.extensions?.code).toBe('VALIDATION');
  });

  it('re-parente une capacité et recalcule la référence en cascade', async () => {
    const create = async (name: string, parentId?: string) =>
      (
        await gql(
          `mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId number } }`,
          { i: parentId === undefined ? { name } : { name, parentId } },
        )
      ).data.createCapability;
    const refOf = async (sysId: string) =>
      (await gql(`query ($id: ID!) { capabilityById(sysId: $id) { number } }`, { id: sysId })).data
        .capabilityById.number;

    const a = await create('Target management');
    const b = await create('Source management');
    const x = await create('Branch', b.sysId);
    const y = await create('Leaf', x.sysId);

    await gql(
      `mutation ($id: ID!, $i: CapabilityInput!) { updateCapability(sysId: $id, input: $i) { number } }`,
      { id: x.sysId, i: { name: 'Branch', parentId: a.sysId } },
    );

    expect(await refOf(x.sysId)).toBe(`${a.number}.01`);
    expect(await refOf(y.sysId)).toBe(`${a.number}.01.01`);
  });

  it('pagine, trie et filtre via capabilitiesPage (côté base) et expose le nom du parent', async () => {
    const root = (
      await gql(`mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`, {
        i: { name: 'ZZ-racine' },
      })
    ).data.createCapability;
    for (const name of ['ZZ-alpha', 'ZZ-beta']) {
      await gql(`mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`, {
        i: { name, parentId: root.sysId },
      });
    }

    const page = await gql(
      `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
         capabilitiesPage(pagination: $p, sort: $s, filter: $f) { items { name parentName } total }
       }`,
      {
        p: { page: 1, perPage: 2 },
        s: [{ field: 'name', order: 'ASC' }],
        f: [{ field: 'name', operator: 'STARTS_WITH', value: 'zz-' }],
      },
    );

    expect(page.errors).toBeUndefined();
    expect(page.data.capabilitiesPage.total).toBe(3);
    expect(page.data.capabilitiesPage.items).toEqual([
      { name: 'ZZ-alpha', parentName: 'ZZ-racine' },
      { name: 'ZZ-beta', parentName: 'ZZ-racine' },
    ]);
  });

  it('pagine, trie et filtre la couverture via coveragePage (côté base)', async () => {
    const covered = (
      await gql(`mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`, {
        i: { name: 'YY-couverte' },
      })
    ).data.createCapability;
    await gql(`mutation ($i: CapabilityInput!) { createCapability(input: $i) { sysId } }`, {
      i: { name: 'YY-écart' },
    });
    const app = (
      await gql(`mutation ($i: ApplicationInput!) { creerApplication(input: $i) { id } }`, {
        i: { nom: 'YY-app', responsableMetier: 'X', statut: 'En service' },
      })
    ).data.creerApplication;
    await gql(
      `mutation ($a: ID!, $c: ID!) { linkApplicationToCapability(applicationId: $a, capabilityId: $c) }`,
      { a: app.id, c: covered.sysId },
    );

    const query = `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
      coveragePage(pagination: $p, sort: $s, filter: $f) {
        items { capability { name } applicationCount gap } total
      }
    }`;
    const all = await gql(query, {
      p: { page: 1, perPage: 10 },
      s: [{ field: 'applicationCount', order: 'DESC' }],
      f: [{ field: 'name', operator: 'STARTS_WITH', value: 'YY-' }],
    });
    expect(all.errors).toBeUndefined();
    expect(all.data.coveragePage.items).toEqual([
      { capability: { name: 'YY-couverte' }, applicationCount: 1, gap: false },
      { capability: { name: 'YY-écart' }, applicationCount: 0, gap: true },
    ]);

    const gapsOnly = await gql(query, {
      p: { page: 1, perPage: 10 },
      s: [],
      f: [
        { field: 'name', operator: 'STARTS_WITH', value: 'YY-' },
        { field: 'gap', operator: 'EQUALS', value: 'Oui' },
      ],
    });
    expect(gapsOnly.data.coveragePage.total).toBe(1);
    expect(gapsOnly.data.coveragePage.items[0].capability.name).toBe('YY-écart');
  });
});
