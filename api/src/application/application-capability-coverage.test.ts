import { describe, it, expect } from 'vitest';
import { createApplicationCapabilityCoverage } from './application-capability-coverage.js';
import { createCapabilityCatalog } from './capability-catalog.js';
import { InMemoryCapabilityRepository } from '../adapters/outbound/persistence/in-memory-capability-repository.js';
import { InMemoryCoverageRepository } from '../adapters/outbound/persistence/in-memory-coverage-repository.js';
import { InMemoryNumberGenerator } from '../adapters/outbound/persistence/in-memory-number-generator.js';
import { ErreurValidation } from '../domain/errors.js';

function setup(applicationIds: string[] = []) {
  const capabilityRepository = new InMemoryCapabilityRepository();
  const coverageRepository = new InMemoryCoverageRepository();
  let counter = 0;
  const catalog = createCapabilityCatalog({
    repository: capabilityRepository,
    numberGenerator: new InMemoryNumberGenerator(),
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
});
