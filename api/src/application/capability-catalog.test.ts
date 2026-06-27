import { describe, it, expect } from 'vitest';
import { createCapabilityCatalog } from './capability-catalog.js';
import { InMemoryCapabilityRepository } from '../adapters/outbound/persistence/in-memory-capability-repository.js';
import { InMemoryNumberGenerator } from '../adapters/outbound/persistence/in-memory-number-generator.js';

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
});
