/** Liens « une application supporte une capacité » (many-to-many), cf. ADR 0012. */
export interface CoverageRepository {
  /** Idempotent : lier deux fois ne crée pas de doublon. */
  link(applicationId: string, capabilityId: string): Promise<void>;
  unlink(applicationId: string, capabilityId: string): Promise<void>;
  /** Nombre d'applications par capacité (clé = sysId de la capacité). */
  applicationCountByCapability(): Promise<Map<string, number>>;
  /** Identifiants des applications supportant une capacité. */
  applicationIdsForCapability(capabilityId: string): Promise<readonly string[]>;
}
