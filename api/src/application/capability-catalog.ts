import type { Capability } from '../domain/capability.js';
import { ErreurValidation } from '../domain/errors.js';
import type { CapabilityRepository } from '../domain/ports/capability-repository.js';
import type { ListQuery, Page } from '../domain/ports/list-query.js';
import type { SequenceCounter } from '../domain/ports/sequence-counter.js';

const CAPABILITY_PREFIX = 'CAP';
const LEVEL_WIDTH = 2;

function level(value: number): string {
  return String(value).padStart(LEVEL_WIDTH, '0');
}

/** Dernier segment d'un numéro hiérarchique (« CAP01.02 » → « 02 »). */
function lastSegment(value: string): string {
  const dot = value.lastIndexOf('.');
  return dot === -1 ? value : value.slice(dot + 1);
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
  listCapabilitiesPage(query: ListQuery): Promise<Page<Capability>>;
  updateCapability(sysId: string, input: CapabilityInput): Promise<Capability>;
}

export function createCapabilityCatalog(deps: CapabilityCatalogDependencies): CapabilityCatalog {
  const { repository } = deps;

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

  /**
   * Numéro hiérarchique (ADR 0011/0012) : racine = `CAP01`, enfant =
   * `<numéro du parent>.01`. Trié, la liste révèle l'arbre.
   */
  async function nextNumber(parent: Capability | undefined): Promise<string> {
    const scope = parent?.sysId ?? CAPABILITY_PREFIX;
    const sequence = level(await deps.counter.next(scope));
    return parent === undefined
      ? `${CAPABILITY_PREFIX}${sequence}`
      : `${parent.number}.${sequence}`;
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
        number: await nextNumber(parent),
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

    async listCapabilitiesPage(query) {
      return repository.page(query);
    },

    async updateCapability(sysId, input) {
      const existing = await repository.bySysId(sysId);
      if (existing === undefined) {
        throw new ErreurValidation([`Capability "${sysId}" does not exist.`]);
      }

      const violations: string[] = [];
      if (!input.name?.trim()) violations.push('Name is required.');

      let newParent: Capability | undefined;
      if (input.parentId !== undefined) {
        newParent = await repository.bySysId(input.parentId);
        if (newParent === undefined) {
          violations.push(`Parent capability "${input.parentId}" does not exist.`);
        } else if (await isTargetOrDescendant(input.parentId, sysId)) {
          violations.push('A capability cannot be its own ancestor (cycle).');
        }
      }
      if (violations.length === 0) {
        await validateSiblingNameUnique(input.parentId, input.name, sysId, violations);
      }
      if (violations.length > 0) throw new ErreurValidation(violations);

      const now = deps.now();
      const parentChanged = (input.parentId ?? null) !== (existing.parentId ?? null);

      // Re-parentage : le numéro est recalculé et propagé aux descendants.
      let number = existing.number;
      if (parentChanged) {
        number = await nextNumber(newParent);
      }

      const updated: Capability = {
        sysId: existing.sysId,
        number,
        name: input.name.trim(),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        sysCreatedOn: existing.sysCreatedOn,
        ...(existing.sysCreatedBy !== undefined && { sysCreatedBy: existing.sysCreatedBy }),
        sysUpdatedOn: now,
        sysModCount: existing.sysModCount + 1,
      };
      await repository.save(updated);

      if (parentChanged) {
        await recomputeDescendants(sysId, number, now);
      }
      return updated;
    },
  };

  /** Propage le nouveau numéro d'un nœud à tout son sous-arbre (préfixe). */
  async function recomputeDescendants(
    rootSysId: string,
    rootNumber: string,
    now: Date,
  ): Promise<void> {
    const childrenByParent = new Map<string, Capability[]>();
    for (const capability of await repository.all()) {
      if (capability.parentId !== undefined) {
        const siblings = childrenByParent.get(capability.parentId) ?? [];
        siblings.push(capability);
        childrenByParent.set(capability.parentId, siblings);
      }
    }

    const stack = (childrenByParent.get(rootSysId) ?? []).map((child) => ({
      node: child,
      number: `${rootNumber}.${lastSegment(child.number)}`,
    }));

    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined) break;
      await repository.save({
        ...current.node,
        number: current.number,
        sysUpdatedOn: now,
        sysModCount: current.node.sysModCount + 1,
      });
      for (const child of childrenByParent.get(current.node.sysId) ?? []) {
        stack.push({ node: child, number: `${current.number}.${lastSegment(child.number)}` });
      }
    }
  }
}
