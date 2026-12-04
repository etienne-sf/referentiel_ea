import type { Prisma, PrismaClient } from '@prisma/client';
import type { Capability } from '../../../domain/capability.js';
import type { CapabilityRepository } from '../../../domain/ports/capability-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { orderByFrom, whereFrom } from './prisma-list-query.js';

// Champs autorisés au tri / filtre (même nom côté domaine et côté colonne).
const ALLOWED_FIELDS = new Set(['number', 'name', 'description']);

interface CapabilityRow {
  sys_id: string;
  number: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  sys_created_on: Date;
  sys_created_by: string | null;
  sys_updated_on: Date;
  sys_updated_by: string | null;
  sys_mod_count: number;
}

export function toDomain(row: CapabilityRow): Capability {
  return {
    sysId: row.sys_id,
    number: row.number,
    name: row.name,
    ...(row.description !== null && { description: row.description }),
    ...(row.parent_id !== null && { parentId: row.parent_id }),
    sysCreatedOn: row.sys_created_on,
    ...(row.sys_created_by !== null && { sysCreatedBy: row.sys_created_by }),
    sysUpdatedOn: row.sys_updated_on,
    ...(row.sys_updated_by !== null && { sysUpdatedBy: row.sys_updated_by }),
    sysModCount: row.sys_mod_count,
  };
}

function toColumns(capability: Capability) {
  return {
    number: capability.number,
    name: capability.name,
    description: capability.description ?? null,
    parent_id: capability.parentId ?? null,
    sys_created_on: capability.sysCreatedOn,
    sys_created_by: capability.sysCreatedBy ?? null,
    sys_updated_on: capability.sysUpdatedOn,
    sys_updated_by: capability.sysUpdatedBy ?? null,
    sys_mod_count: capability.sysModCount,
  };
}

export class PrismaCapabilityRepository implements CapabilityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(capability: Capability): Promise<void> {
    await this.prisma.capability.upsert({
      where: { sys_id: capability.sysId },
      create: { sys_id: capability.sysId, ...toColumns(capability) },
      update: toColumns(capability),
    });
  }

  async bySysId(sysId: string): Promise<Capability | undefined> {
    const row = await this.prisma.capability.findUnique({ where: { sys_id: sysId } });
    return row === null ? undefined : toDomain(row);
  }

  async all(): Promise<readonly Capability[]> {
    const rows = await this.prisma.capability.findMany({ orderBy: { name: 'asc' } });
    return rows.map(toDomain);
  }

  async page(query: ListQuery): Promise<Page<Capability>> {
    const where = whereFrom(query.filters, ALLOWED_FIELDS) as Prisma.CapabilityWhereInput;
    const orderBy = orderByFrom(
      query.sort,
      ALLOWED_FIELDS,
    ) as Prisma.CapabilityOrderByWithRelationInput[];
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.capability.findMany({
        where,
        // Par défaut : ordre du numéro hiérarchique, qui révèle l'arbre.
        orderBy: orderBy.length > 0 ? orderBy : [{ number: 'asc' }],
        skip: (query.pagination.page - 1) * query.pagination.perPage,
        take: query.pagination.perPage,
      }),
      this.prisma.capability.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async existsSiblingWithName(
    parentId: string | undefined,
    name: string,
    exceptSysId?: string,
  ): Promise<boolean> {
    const row = await this.prisma.capability.findFirst({
      where: {
        parent_id: parentId ?? null,
        name,
        ...(exceptSysId !== undefined && { sys_id: { not: exceptSysId } }),
      },
      select: { sys_id: true },
    });
    return row !== null;
  }
}
