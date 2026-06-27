import type { CoverageRepository } from '../../../domain/ports/coverage-repository.js';

export class InMemoryCoverageRepository implements CoverageRepository {
  readonly #applicationsByCapability = new Map<string, Set<string>>();

  async link(applicationId: string, capabilityId: string): Promise<void> {
    const applications = this.#applicationsByCapability.get(capabilityId) ?? new Set<string>();
    applications.add(applicationId);
    this.#applicationsByCapability.set(capabilityId, applications);
  }

  async unlink(applicationId: string, capabilityId: string): Promise<void> {
    this.#applicationsByCapability.get(capabilityId)?.delete(applicationId);
  }

  async applicationCountByCapability(): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    for (const [capabilityId, applications] of this.#applicationsByCapability) {
      counts.set(capabilityId, applications.size);
    }
    return counts;
  }

  async applicationIdsForCapability(capabilityId: string): Promise<readonly string[]> {
    return [...(this.#applicationsByCapability.get(capabilityId) ?? new Set<string>())];
  }
}
