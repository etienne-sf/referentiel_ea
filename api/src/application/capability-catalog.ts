import type { Capability } from '../domain/capability.js';
import type { CapabilityRepository } from '../domain/ports/capability-repository.js';
import type { NumberGenerator } from '../domain/ports/number-generator.js';

const CAPABILITY_PREFIX = 'CAP';

export interface CreateCapabilityInput {
  readonly name: string;
  readonly description?: string;
  readonly parentId?: string;
}

export interface CapabilityCatalogDependencies {
  readonly repository: CapabilityRepository;
  readonly numberGenerator: NumberGenerator;
  readonly generateSysId: () => string;
  readonly now: () => Date;
}

export interface CapabilityCatalog {
  createCapability(input: CreateCapabilityInput): Promise<Capability>;
  capabilityById(sysId: string): Promise<Capability | undefined>;
}

export function createCapabilityCatalog(deps: CapabilityCatalogDependencies): CapabilityCatalog {
  return {
    async createCapability(input) {
      const now = deps.now();
      const capability: Capability = {
        sysId: deps.generateSysId(),
        number: await deps.numberGenerator.next(CAPABILITY_PREFIX),
        name: input.name,
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        sysCreatedOn: now,
        sysUpdatedOn: now,
        sysModCount: 0,
      };
      await deps.repository.save(capability);
      return capability;
    },

    async capabilityById(sysId) {
      return deps.repository.bySysId(sysId);
    },
  };
}
