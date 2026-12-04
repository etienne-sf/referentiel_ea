import type { Capability } from '../domain/capability.js';
import { ErreurValidation } from '../domain/errors.js';
import type { ApplicationExistence } from '../domain/ports/application-existence.js';
import type { CapabilityRepository } from '../domain/ports/capability-repository.js';
import type { CoverageRepository } from '../domain/ports/coverage-repository.js';
import type { ListQuery, Page } from '../domain/ports/list-query.js';

export interface CoverageEntry {
  readonly capability: Capability;
  readonly applicationCount: number;
}

export interface ApplicationCapabilityCoverageDependencies {
  readonly capabilityRepository: CapabilityRepository;
  readonly coverageRepository: CoverageRepository;
  readonly applicationExistence: ApplicationExistence;
}

export interface ApplicationCapabilityCoverage {
  linkApplicationToCapability(applicationId: string, capabilityId: string): Promise<void>;
  unlinkApplicationToCapability(applicationId: string, capabilityId: string): Promise<void>;
  coverage(): Promise<readonly CoverageEntry[]>;
  coveragePage(query: ListQuery): Promise<Page<CoverageEntry>>;
  gaps(): Promise<readonly Capability[]>;
  applicationIdsForCapability(capabilityId: string): Promise<readonly string[]>;
}

export function createApplicationCapabilityCoverage(
  deps: ApplicationCapabilityCoverageDependencies,
): ApplicationCapabilityCoverage {
  async function entries(): Promise<CoverageEntry[]> {
    const capabilities = await deps.capabilityRepository.all();
    const counts = await deps.coverageRepository.applicationCountByCapability();
    return capabilities.map((capability) => ({
      capability,
      applicationCount: counts.get(capability.sysId) ?? 0,
    }));
  }

  return {
    async linkApplicationToCapability(applicationId, capabilityId) {
      const violations: string[] = [];
      if ((await deps.capabilityRepository.bySysId(capabilityId)) === undefined) {
        violations.push(`Capability "${capabilityId}" does not exist.`);
      }
      if (!(await deps.applicationExistence.exists(applicationId))) {
        violations.push(`Application "${applicationId}" does not exist.`);
      }
      if (violations.length > 0) throw new ErreurValidation(violations);
      await deps.coverageRepository.link(applicationId, capabilityId);
    },

    async unlinkApplicationToCapability(applicationId, capabilityId) {
      await deps.coverageRepository.unlink(applicationId, capabilityId);
    },

    async coverage() {
      return entries();
    },

    async coveragePage(query) {
      return deps.coverageRepository.coveragePage(query);
    },

    async gaps() {
      return (await entries())
        .filter((entry) => entry.applicationCount === 0)
        .map((entry) => entry.capability);
    },

    async applicationIdsForCapability(capabilityId) {
      return deps.coverageRepository.applicationIdsForCapability(capabilityId);
    },
  };
}
