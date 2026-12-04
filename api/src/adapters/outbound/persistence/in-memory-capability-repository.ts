import type { Capability } from '../../../domain/capability.js';
import type { CapabilityRepository } from '../../../domain/ports/capability-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { applyListQuery } from './in-memory-list-query.js';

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

  async page(query: ListQuery): Promise<Page<Capability>> {
    return applyListQuery(
      [...this.#bySysId.values()],
      query,
      (capability, field) => (capability as unknown as Record<string, unknown>)[field],
    );
  }

  async existsSiblingWithName(
    parentId: string | undefined,
    name: string,
    exceptSysId?: string,
  ): Promise<boolean> {
    for (const capability of this.#bySysId.values()) {
      if (
        capability.parentId === parentId &&
        capability.name === name &&
        capability.sysId !== exceptSysId
      ) {
        return true;
      }
    }
    return false;
  }
}
