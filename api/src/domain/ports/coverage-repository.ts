import type { Capability } from '../capability.js';
import type { ListQuery, Page } from './list-query.js';

/** Une capacité et le nombre d'applications qui la supportent (0 = écart). */
export interface CoverageRow {
  readonly capability: Capability;
  readonly applicationCount: number;
}

/**
 * Champ virtuel « gap » du contrat de liste : critère EQUALS « Oui » (écart,
 * aucune application) ou « Non » (couverte). « true » / « false » acceptés.
 */
export function isGapFilterValue(value: string | undefined): boolean {
  const v = (value ?? '').trim().toLowerCase();
  return v === 'oui' || v === 'true';
}

/** Liens « une application supporte une capacité » (many-to-many), cf. ADR 0012. */
export interface CoverageRepository {
  /** Idempotent : lier deux fois ne crée pas de doublon. */
  link(applicationId: string, capabilityId: string): Promise<void>;
  unlink(applicationId: string, capabilityId: string): Promise<void>;
  /** Nombre d'applications par capacité (clé = sysId de la capacité). */
  applicationCountByCapability(): Promise<Map<string, number>>;
  /** Identifiants des applications supportant une capacité. */
  applicationIdsForCapability(capabilityId: string): Promise<readonly string[]>;
  /**
   * Page de couverture côté base (contrat de liste, ADR 0013) : champs number,
   * name, description (texte), applicationCount (tri), gap (critère EQUALS Oui/Non, tri).
   */
  coveragePage(query: ListQuery): Promise<Page<CoverageRow>>;
}
