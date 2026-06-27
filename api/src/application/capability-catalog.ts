import type { Capability } from '../domain/capability.js';
import { ErreurValidation } from '../domain/errors.js';
import type { CapabilityRepository } from '../domain/ports/capability-repository.js';
import type { SequenceCounter } from '../domain/ports/sequence-counter.js';

const CAPABILITY_PREFIX = 'CAP';
const LEVEL_WIDTH = 2;

function level(value: number): string {
  return String(value).padStart(LEVEL_WIDTH, '0');
}

export interface CapabilityInput {
  readonly name: string;
  readonly description?: string;
  readonly parentId?: string;
}

export interface CapabilityCatalogDependencies {
  readonly repository: CapabilityRepository;
  readonly counter: SequenceCounter;
  readonly generateSysId: () => string;
  readonly now: () => Date;
}

export interface CapabilityCatalog {
  createCapability(input: CapabilityInput): Promise<Capability>;
  capabilityById(sysId: string): Promise<Capability | undefined>;
  listCapabilities(): Promise<readonly Capability[]>;
  updateCapability(sysId: string, input: CapabilityInput): Promise<Capability>;
}

export function createCapabilityCatalog(deps: CapabilityCatalogDependencies): CapabilityCatalog {
  const { repository } = deps;

  /**
   * Référence hiérarchique (ADR 0011/0012) : racine = `CAP01`, enfant =
   * `<ref du parent>.01`. Triée, la liste révèle l'arbre. Affectée à la
   * création ; stable ensuite (un re-parentage ne la recalcule pas en v1).
   */
  async function nextRefId(parent: Capability | undefined): Promise<string> {
    if (parent === undefined) {
      return `${CAPABILITY_PREFIX}${level(await deps.counter.next(CAPABILITY_PREFIX))}`;
    }
    return `${parent.refId}.${level(await deps.counter.next(parent.sysId))}`;
  }

  async function validateSiblingNameUnique(
    parentId: string | undefined,
    name: string,
    exceptSysId: string | undefined,
    violations: string[],
  ): Promise<void> {
    if (await repository.existsSiblingWithName(parentId, name.trim(), exceptSysId)) {
      violations.push(`A sibling capability named "${name.trim()}" already exists.`);
    }
  }

  /** Vrai si `candidate` est `target` ou l'un de ses descendants (⇒ cycle si on reparente). */
  async function isTargetOrDescendant(candidate: string, target: string): Promise<boolean> {
    const seen = new Set<string>();
    let current: string | undefined = candidate;
    while (current !== undefined && !seen.has(current)) {
      if (current === target) return true;
      seen.add(current);
      current = (await repository.bySysId(current))?.parentId;
    }
    return false;
  }

  return {
    async createCapability(input) {
      const violations: string[] = [];
      if (!input.name?.trim()) violations.push('Name is required.');

      let parent: Capability | undefined;
      if (input.parentId !== undefined) {
        parent = await repository.bySysId(input.parentId);
        if (parent === undefined) {
          violations.push(`Parent capability "${input.parentId}" does not exist.`);
        }
      }
      if (violations.length === 0) {
        await validateSiblingNameUnique(input.parentId, input.name, undefined, violations);
      }
      if (violations.length > 0) throw new ErreurValidation(violations);

      const now = deps.now();
      const capability: Capability = {
        sysId: deps.generateSysId(),
        refId: await nextRefId(parent),
        name: input.name.trim(),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        sysCreatedOn: now,
        sysUpdatedOn: now,
        sysModCount: 0,
      };
      await repository.save(capability);
      return capability;
    },

    async capabilityById(sysId) {
      return repository.bySysId(sysId);
    },

    async listCapabilities() {
      return repository.all();
    },

    async updateCapability(sysId, input) {
      const existing = await repository.bySysId(sysId);
      if (existing === undefined) {
        throw new ErreurValidation([`Capability "${sysId}" does not exist.`]);
      }

      const violations: string[] = [];
      if (!input.name?.trim()) violations.push('Name is required.');
      if (input.parentId !== undefined) {
        if ((await repository.bySysId(input.parentId)) === undefined) {
          violations.push(`Parent capability "${input.parentId}" does not exist.`);
        } else if (await isTargetOrDescendant(input.parentId, sysId)) {
          violations.push('A capability cannot be its own ancestor (cycle).');
        }
      }
      if (violations.length === 0) {
        await validateSiblingNameUnique(input.parentId, input.name, sysId, violations);
      }
      if (violations.length > 0) throw new ErreurValidation(violations);

      const updated: Capability = {
        sysId: existing.sysId,
        refId: existing.refId,
        name: input.name.trim(),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        sysCreatedOn: existing.sysCreatedOn,
        ...(existing.sysCreatedBy !== undefined && { sysCreatedBy: existing.sysCreatedBy }),
        sysUpdatedOn: deps.now(),
        sysModCount: existing.sysModCount + 1,
      };
      await repository.save(updated);
      return updated;
    },
  };
}
