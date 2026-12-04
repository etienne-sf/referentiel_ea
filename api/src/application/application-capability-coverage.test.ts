import { describe, it, expect } from 'vitest';
import { createApplicationCapabilityCoverage } from './application-capability-coverage.js';
import { createCapabilityCatalog } from './capability-catalog.js';
import { InMemoryCapabilityRepository } from '../adapters/outbound/persistence/in-memory-capability-repository.js';
import { InMemoryCoverageRepository } from '../adapters/outbound/persistence/in-memory-coverage-repository.js';
import { InMemorySequenceCounter } from '../adapters/outbound/persistence/in-memory-sequence-counter.js';
import { ErreurValidation } from '../domain/errors.js';

function setup(applicationIds: string[] = []) {
  const capabilityRepository = new InMemoryCapabilityRepository();
  const coverageRepository = new InMemoryCoverageRepository(capabilityRepository);
  let counter = 0;
  const catalog = createCapabilityCatalog({
    repository: capabilityRepository,
    counter: new InMemorySequenceCounter(),
    generateSysId: () => `cap-${++counter}`,
    now: () => new Date('2026-06-27T00:00:00.000Z'),
  });
  const applications = new Set(applicationIds);
  const coverage = createApplicationCapabilityCoverage({
    capabilityRepository,
    coverageRepository,
    applicationExistence: { exists: async (id) => applications.has(id) },
  });
  return { catalog, coverage };
}

describe('Application–capability coverage', () => {
  it('a capability with no application is a gap', async () => {
    const { catalog, coverage } = setup();
    const cap = await catalog.createCapability({ name: 'Billing' });
    expect((await coverage.gaps()).map((c) => c.sysId)).toContain(cap.sysId);
  });

  it('linking an application covers the capability', async () => {
    const { catalog, coverage } = setup(['app-1']);
    const cap = await catalog.createCapability({ name: 'Billing' });

    await coverage.linkApplicationToCapability('app-1', cap.sysId);

    const entries = await coverage.coverage();
    expect(entries.find((e) => e.capability.sysId === cap.sysId)?.applicationCount).toBe(1);
    expect((await coverage.gaps()).map((c) => c.sysId)).not.toContain(cap.sysId);
  });

  it('linking is idempotent', async () => {
    const { catalog, coverage } = setup(['app-1']);
    const cap = await catalog.createCapability({ name: 'Billing' });

    await coverage.linkApplicationToCapability('app-1', cap.sysId);
    await coverage.linkApplicationToCapability('app-1', cap.sysId);

    const entries = await coverage.coverage();
    expect(entries.find((e) => e.capability.sysId === cap.sysId)?.applicationCount).toBe(1);
  });

  it('unlinking turns the capability back into a gap', async () => {
    const { catalog, coverage } = setup(['app-1']);
    const cap = await catalog.createCapability({ name: 'Billing' });

    await coverage.linkApplicationToCapability('app-1', cap.sysId);
    await coverage.unlinkApplicationToCapability('app-1', cap.sysId);

    expect((await coverage.gaps()).map((c) => c.sysId)).toContain(cap.sysId);
  });

  it('rejects linking to a missing capability', async () => {
    const { coverage } = setup(['app-1']);
    await expect(coverage.linkApplicationToCapability('app-1', 'missing')).rejects.toBeInstanceOf(
      ErreurValidation,
    );
  });

  it('rejects linking a missing application', async () => {
    const { catalog, coverage } = setup([]);
    const cap = await catalog.createCapability({ name: 'Billing' });
    await expect(coverage.linkApplicationToCapability('missing', cap.sysId)).rejects.toBeInstanceOf(
      ErreurValidation,
    );
  });

  it('lists application ids for a capability', async () => {
    const { catalog, coverage } = setup(['app-1', 'app-2']);
    const cap = await catalog.createCapability({ name: 'Billing' });
    await coverage.linkApplicationToCapability('app-1', cap.sysId);
    await coverage.linkApplicationToCapability('app-2', cap.sysId);

    const ids = await coverage.applicationIdsForCapability(cap.sysId);
    expect([...ids].sort()).toEqual(['app-1', 'app-2']);
  });

  it('lists a coverage page: gaps filtered, sorted by application count, paginated', async () => {
    const { catalog, coverage } = setup(['app-1', 'app-2']);
    const billing = await catalog.createCapability({ name: 'Billing' });
    const crm = await catalog.createCapability({ name: 'Customer management' });
    await catalog.createCapability({ name: 'Payroll' });
    await catalog.createCapability({ name: 'Procurement' });
    await coverage.linkApplicationToCapability('app-1', billing.sysId);
    await coverage.linkApplicationToCapability('app-1', crm.sysId);
    await coverage.linkApplicationToCapability('app-2', crm.sysId);

    const covered = await coverage.coveragePage({
      pagination: { page: 1, perPage: 10 },
      sort: [{ field: 'applicationCount', order: 'DESC' }],
      filters: [{ field: 'gap', operator: 'EQUALS', value: 'Non' }],
    });
    expect(covered.total).toBe(2);
    expect(covered.items.map((e) => [e.capability.name, e.applicationCount])).toEqual([
      ['Customer management', 2],
      ['Billing', 1],
    ]);

    const gaps = await coverage.coveragePage({
      pagination: { page: 1, perPage: 1 },
      sort: [{ field: 'name', order: 'ASC' }],
      filters: [{ field: 'gap', operator: 'EQUALS', value: 'Oui' }],
    });
    expect(gaps.total).toBe(2);
    expect(gaps.items.map((e) => e.capability.name)).toEqual(['Payroll']);
  });
});
