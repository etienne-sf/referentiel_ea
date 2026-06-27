import type { Capability } from '../capability.js';

export interface CapabilityRepository {
  save(capability: Capability): Promise<void>;
  bySysId(sysId: string): Promise<Capability | undefined>;
  all(): Promise<readonly Capability[]>;
  existsSiblingWithName(
    parentId: string | undefined,
    name: string,
    exceptSysId?: string,
  ): Promise<boolean>;
}
