import { describe, it, expect } from 'vitest';
import { createCapabilityCatalog } from './capability-catalog.js';
import { InMemoryCapabilityRepository } from '../adapters/outbound/persistence/in-memory-capability-repository.js';
import { InMemoryNumberGenerator } from '../adapters/outbound/persistence/in-memory-number-generator.js';
import { ErreurValidation } from '../domain/errors.js';

function createTestCatalog() {
  let counter = 0;
  return createCapabilityCatalog({
    repository: new InMemoryCapabilityRepository(),
    numberGenerator: new InMemoryNumberGenerator(),
    generateSysId: () => `cap-${++counter}`,
    now: () => new Date('2026-06-27T00:00:00.000Z'),
  });
}

describe('Capability catalog', () => {
  it('creating a root capability makes it retrievable with a generated number', async () => {
    const catalog = createTestCatalog();

    const created = await catalog.createCapability({ name: 'Manage orders' });
    expect(created.number).toBe('CAP000001');
    expect(created.sysModCount).toBe(0);

    const reread = await catalog.capabilityById(created.sysId);
    expect(reread?.name).toBe('Manage orders');
    expect(reread?.number).toBe('CAP000001');
  });

  it('assigns sequential numbers', async () => {
    const catalog = createTestCatalog();
    const first = await catalog.createCapability({ name: 'A' });
    const second = await catalog.createCapability({ name: 'B' });
    expect([first.number, second.number]).toEqual(['CAP000001', 'CAP000002']);
  });

  it('requires a name', async () => {
    const catalog = createTestCatalog();
    await expect(catalog.createCapability({ name: '  ' })).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('creates a child under an existing parent', async () => {
    const catalog = createTestCatalog();
    const parent = await catalog.createCapability({ name: 'Customer relationship' });
    const child = await catalog.createCapability({ name: 'Manage leads', parentId: parent.sysId });
    expect(child.parentId).toBe(parent.sysId);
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
    const hr = await catalog.createCapability({ name: 'HR' });
    const purchasing = await catalog.createCapability({ name: 'Purchasing' });
    await catalog.createCapability({ name: 'Manage contracts', parentId: hr.sysId });
    const second = await catalog.createCapability({
      name: 'Manage contracts',
      parentId: purchasing.sysId,
    });
    expect(second.name).toBe('Manage contracts');
  });

  it('lists capabilities', async () => {
    const catalog = createTestCatalog();
    await catalog.createCapability({ name: 'A' });
    await catalog.createCapability({ name: 'B' });
    const all = await catalog.listCapabilities();
    expect(all.map((c) => c.name).sort()).toEqual(['A', 'B']);
  });

  it('updating a capability increments sysModCount', async () => {
    const catalog = createTestCatalog();
    const created = await catalog.createCapability({ name: 'Old name' });
    const updated = await catalog.updateCapability(created.sysId, { name: 'New name' });
    expect(updated.name).toBe('New name');
    expect(updated.sysModCount).toBe(1);
  });

  it('re-parents a capability', async () => {
    const catalog = createTestCatalog();
    const a = await catalog.createCapability({ name: 'A' });
    const b = await catalog.createCapability({ name: 'B' });
    const moved = await catalog.updateCapability(b.sysId, { name: 'B', parentId: a.sysId });
    expect(moved.parentId).toBe(a.sysId);
  });

  it('prevents creating a cycle when re-parenting', async () => {
    const catalog = createTestCatalog();
    const a = await catalog.createCapability({ name: 'A' });
    const b = await catalog.createCapability({ name: 'B', parentId: a.sysId });
    await expect(
      catalog.updateCapability(a.sysId, { name: 'A', parentId: b.sysId }),
    ).rejects.toBeInstanceOf(ErreurValidation);
  });
});
