import type { PrismaClient } from '@prisma/client';
import type { SequenceCounter } from '../../../domain/ports/sequence-counter.js';

/** Compteur transactionnel adossé à la table `sys_number` (ADR 0011). */
export class PrismaSequenceCounter implements SequenceCounter {
  constructor(private readonly prisma: PrismaClient) {}

  async next(scope: string): Promise<number> {
    const row = await this.prisma.sysNumber.upsert({
      where: { scope },
      create: { scope, next: 2 },
      update: { next: { increment: 1 } },
    });
    return row.next - 1;
  }
}
