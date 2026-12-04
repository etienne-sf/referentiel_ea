import type { CapabilityRepository } from '../../../domain/ports/capability-repository.js';
import {
  isGapFilterValue,
  type CoverageRepository,
  type CoverageRow,
} from '../../../domain/ports/coverage-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { applyListQuery } from './in-memory-list-query.js';

export class InMemoryCoverageRepository implements CoverageRepository {
  readonly #applicationsByCapability = new Map<string, Set<string>>();

  /** `capabilities` : source des capacités, requise pour `coveragePage`. */
  constructor(private readonly capabilities?: CapabilityRepository) {}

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

  async coveragePage(query: ListQuery): Promise<Page<CoverageRow>> {
    if (!this.capabilities) throw new Error('InMemoryCoverageRepository : capacités non fournies.');
    const rows: CoverageRow[] = (await this.capabilities.all()).map((capability) => ({
      capability,
      applicationCount: this.#applicationsByCapability.get(capability.sysId)?.size ?? 0,
    }));
    // « gap » : critère EQUALS Oui/Non (même sémantique que l'adaptateur Prisma).
    const gapFilters = query.filters.filter((f) => f.field === 'gap');
    const filtered = rows.filter((row) =>
      gapFilters.every((f) => (row.applicationCount === 0) === isGapFilterValue(f.value)),
    );
    return applyListQuery(
      filtered,
      { ...query, filters: query.filters.filter((f) => f.field !== 'gap') },
      (row, field) => {
        if (field === 'applicationCount') return row.applicationCount;
        if (field === 'gap') return row.applicationCount === 0 ? 'Oui' : 'Non';
        return (row.capability as unknown as Record<string, unknown>)[field];
      },
    );
  }

  async applicationIdsForCapability(capabilityId: string): Promise<readonly string[]> {
    return [...(this.#applicationsByCapability.get(capabilityId) ?? new Set<string>())];
  }
}
