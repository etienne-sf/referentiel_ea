import type { Capability } from '../../../domain/capability.js';
import type { CapabilityRepository } from '../../../domain/ports/capability-repository.js';

export class InMemoryCapabilityRepository implements CapabilityRepository {
  readonly #bySysId = new Map<string, Capability>();

  async save(capability: Capability): Promise<void> {
    this.#bySysId.set(capability.sysId, capability);
  }

  async bySysId(sysId: string): Promise<Capability | undefined> {
    return this.#bySysId.get(sysId);
  }

  async all(): Promise<readonly Capability[]> {
    return [...this.#bySysId.values()];
  }
}
