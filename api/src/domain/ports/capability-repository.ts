import type { Capability } from '../capability.js';
import type { ListQuery, Page } from './list-query.js';

export interface CapabilityRepository {
  save(capability: Capability): Promise<void>;
  bySysId(sysId: string): Promise<Capability | undefined>;
  all(): Promise<readonly Capability[]>;
  /** Page triée / filtrée / paginée côté base (contrat de liste, ADR 0013). */
  page(query: ListQuery): Promise<Page<Capability>>;
  existsSiblingWithName(
    parentId: string | undefined,
    name: string,
    exceptSysId?: string,
  ): Promise<boolean>;
}
