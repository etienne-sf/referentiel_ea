import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import {
  isGapFilterValue,
  type CoverageRepository,
  type CoverageRow,
} from '../../../domain/ports/coverage-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { toDomain as capabilityToDomain } from './prisma-capability-repository.js';
import { whereFrom } from './prisma-list-query.js';

const TEXT_FIELDS = new Set(['number', 'name', 'description']);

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

  async coveragePage(query: ListQuery): Promise<Page<CoverageRow>> {
    const conditions: Prisma.CapabilityWhereInput[] = [
      whereFrom(query.filters, TEXT_FIELDS) as Prisma.CapabilityWhereInput,
      ...query.filters
        .filter((f) => f.field === 'gap' && f.operator === 'EQUALS')
        .map((f) =>
          isGapFilterValue(f.value) ? { coverages: { none: {} } } : { coverages: { some: {} } },
        ),
    ];
    const where: Prisma.CapabilityWhereInput = { AND: conditions };
    const orderBy = query.sort.flatMap<Prisma.CapabilityOrderByWithRelationInput>((item) => {
      const dir = item.order === 'DESC' ? 'desc' : 'asc';
      if (item.field === 'applicationCount') return [{ coverages: { _count: dir } }];
      // « gap » croissant : Non (couverte) avant Oui (écart) = nombre décroissant.
      if (item.field === 'gap') return [{ coverages: { _count: dir === 'asc' ? 'desc' : 'asc' } }];
      if (TEXT_FIELDS.has(item.field)) return [{ [item.field]: dir }];
      return [];
    });
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.capability.findMany({
        where,
        // Départage stable : numéro hiérarchique (révèle l'arbre).
        orderBy: [...orderBy, { number: 'asc' }],
        skip: (query.pagination.page - 1) * query.pagination.perPage,
        take: query.pagination.perPage,
        include: { _count: { select: { coverages: true } } },
      }),
      this.prisma.capability.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        capability: capabilityToDomain(row),
        applicationCount: row._count.coverages,
      })),
      total,
    };
  }

  async applicationIdsForCapability(capabilityId: string): Promise<readonly string[]> {
    const rows = await this.prisma.applicationCapability.findMany({
      where: { capability_id: capabilityId },
      select: { application_id: true },
    });
    return rows.map((row) => row.application_id);
  }
}
