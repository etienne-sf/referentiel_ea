import { describe, it, expect } from 'vitest';
import { createCapabilityCatalog } from './capability-catalog.js';
import { InMemoryCapabilityRepository } from '../adapters/outbound/persistence/in-memory-capability-repository.js';
import { InMemorySequenceCounter } from '../adapters/outbound/persistence/in-memory-sequence-counter.js';
import { ErreurValidation } from '../domain/errors.js';

function createTestCatalog() {
  let counter = 0;
  return createCapabilityCatalog({
    repository: new InMemoryCapabilityRepository(),
    counter: new InMemorySequenceCounter(),
    generateSysId: () => `cap-${++counter}`,
    now: () => new Date('2026-06-27T00:00:00.000Z'),
  });
}

describe('Capability catalog', () => {
  it('creating a root capability makes it retrievable with a hierarchical reference', async () => {
    const catalog = createTestCatalog();

    const created = await catalog.createCapability({ name: 'Customer management' });
    expect(created.number).toBe('CAP01');
    expect(created.sysModCount).toBe(0);

    const reread = await catalog.capabilityById(created.sysId);
    expect(reread?.name).toBe('Customer management');
    expect(reread?.number).toBe('CAP01');
  });

  it('builds references that reveal the hierarchy when sorted', async () => {
    const catalog = createTestCatalog();
    const customer = await catalog.createCapability({ name: 'Customer management' });
    const finance = await catalog.createCapability({ name: 'Finance' });
    const leads = await catalog.createCapability({
      name: 'Lead management',
      parentId: customer.sysId,
    });
    const support = await catalog.createCapability({
      name: 'Support management',
      parentId: customer.sysId,
    });

    expect([customer.number, finance.number, leads.number, support.number]).toEqual([
      'CAP01',
      'CAP02',
      'CAP01.01',
      'CAP01.02',
    ]);
  });

  it('requires a name', async () => {
    const catalog = createTestCatalog();
    await expect(catalog.createCapability({ name: '  ' })).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('creates a child under an existing parent', async () => {
    const catalog = createTestCatalog();
    const parent = await catalog.createCapability({ name: 'Customer management' });
    const child = await catalog.createCapability({
      name: 'Lead management',
      parentId: parent.sysId,
    });
    expect(child.parentId).toBe(parent.sysId);
    expect(child.number).toBe('CAP01.01');
  });

  it('rejects a child whose parent does not exist', async () => {
    const catalog = createTestCatalog();
    await expect(
      catalog.createCapability({ name: 'Orphan', parentId: 'missing' }),
    ).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('rejects two siblings with the same name', async () => {
    const catalog = createTestCatalog();
    const parent = await catalog.createCapability({ name: 'Finance' });
    await catalog.createCapability({ name: 'Billing', parentId: parent.sysId });
    await expect(
      catalog.createCapability({ name: 'Billing', parentId: parent.sysId }),
    ).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('allows the same name under different parents', async () => {
    const catalog = createTestCatalog();
    const hr = await catalog.createCapability({ name: 'HR management' });
    const purchasing = await catalog.createCapability({ name: 'Purchasing' });
    await catalog.createCapability({ name: 'Contract management', parentId: hr.sysId });
    const second = await catalog.createCapability({
      name: 'Contract management',
      parentId: purchasing.sysId,
    });
    expect(second.name).toBe('Contract management');
  });

  it('lists capabilities', async () => {
    const catalog = createTestCatalog();
    await catalog.createCapability({ name: 'A management' });
    await catalog.createCapability({ name: 'B management' });
    const all = await catalog.listCapabilities();
    expect(all.map((c) => c.name).sort()).toEqual(['A management', 'B management']);
  });

  it('updating a capability increments sysModCount and keeps the reference', async () => {
    const catalog = createTestCatalog();
    const created = await catalog.createCapability({ name: 'Old name' });
    const updated = await catalog.updateCapability(created.sysId, { name: 'New name' });
    expect(updated.name).toBe('New name');
    expect(updated.sysModCount).toBe(1);
    expect(updated.number).toBe(created.number);
  });

  it('re-parents a capability and recomputes its reference', async () => {
    const catalog = createTestCatalog();
    const a = await catalog.createCapability({ name: 'A management' }); // CAP01
    const b = await catalog.createCapability({ name: 'B management' }); // CAP02
    const child = await catalog.createCapability({ name: 'Child', parentId: b.sysId }); // CAP02.01

    const moved = await catalog.updateCapability(child.sysId, {
      name: 'Child',
      parentId: a.sysId,
    });

    expect(moved.parentId).toBe(a.sysId);
    expect(moved.number).toBe('CAP01.01');
  });

  it('re-parenting cascades the new reference to descendants', async () => {
    const catalog = createTestCatalog();
    const a = await catalog.createCapability({ name: 'A management' }); // CAP01
    const b = await catalog.createCapability({ name: 'B management' }); // CAP02
    const x = await catalog.createCapability({ name: 'X', parentId: b.sysId }); // CAP02.01
    const y = await catalog.createCapability({ name: 'Y', parentId: x.sysId }); // CAP02.01.01

    await catalog.updateCapability(x.sysId, { name: 'X', parentId: a.sysId });

    expect((await catalog.capabilityById(x.sysId))?.number).toBe('CAP01.01');
    expect((await catalog.capabilityById(y.sysId))?.number).toBe('CAP01.01.01');
  });

  it('prevents creating a cycle when re-parenting', async () => {
    const catalog = createTestCatalog();
    const a = await catalog.createCapability({ name: 'A management' });
    const b = await catalog.createCapability({ name: 'B management', parentId: a.sysId });
    await expect(
      catalog.updateCapability(a.sysId, { name: 'A management', parentId: b.sysId }),
    ).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('lists a page of capabilities, filtered, sorted and paginated', async () => {
    const catalog = createTestCatalog();
    const customer = await catalog.createCapability({ name: 'Customer management' });
    await catalog.createCapability({ name: 'Lead management', parentId: customer.sysId });
    await catalog.createCapability({ name: 'Support management', parentId: customer.sysId });
    await catalog.createCapability({ name: 'Finance' });

    const page = await catalog.listCapabilitiesPage({
      pagination: { page: 1, perPage: 2 },
      sort: [{ field: 'name', order: 'DESC' }],
      filters: [{ field: 'name', operator: 'CONTAINS', value: 'management' }],
    });

    expect(page.total).toBe(3);
    expect(page.items.map((c) => c.name)).toEqual(['Support management', 'Lead management']);
  });
});
