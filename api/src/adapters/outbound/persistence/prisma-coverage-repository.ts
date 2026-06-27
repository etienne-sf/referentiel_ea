import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { CoverageRepository } from '../../../domain/ports/coverage-repository.js';

export class PrismaCoverageRepository implements CoverageRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly now: () => Date,
  ) {}

  async link(applicationId: string, capabilityId: string): Promise<void> {
    const existing = await this.prisma.applicationCapability.findUnique({
      where: {
        application_id_capability_id: {
          application_id: applicationId,
          capability_id: capabilityId,
        },
      },
      select: { sys_id: true },
    });
    if (existing !== null) return; // idempotent

    const now = this.now();
    await this.prisma.applicationCapability.create({
      data: {
        sys_id: randomUUID(),
        application_id: applicationId,
        capability_id: capabilityId,
        sys_created_on: now,
        sys_updated_on: now,
        sys_mod_count: 0,
      },
    });
  }

  async unlink(applicationId: string, capabilityId: string): Promise<void> {
    await this.prisma.applicationCapability.deleteMany({
      where: { application_id: applicationId, capability_id: capabilityId },
    });
  }

  async applicationCountByCapability(): Promise<Map<string, number>> {
    const groups = await this.prisma.applicationCapability.groupBy({
      by: ['capability_id'],
      _count: { _all: true },
    });
    const counts = new Map<string, number>();
    for (const group of groups) {
      counts.set(group.capability_id, group._count._all);
    }
    return counts;
  }

  async applicationIdsForCapability(capabilityId: string): Promise<readonly string[]> {
    const rows = await this.prisma.applicationCapability.findMany({
      where: { capability_id: capabilityId },
      select: { application_id: true },
    });
    return rows.map((row) => row.application_id);
  }
}
