import type { PrismaClient } from '@prisma/client';
import type { NumberGenerator } from '../../../domain/ports/number-generator.js';

const SEQUENCE_WIDTH = 6;

/** Génère le `number` à partir de la table de compteurs `sys_number` (ADR 0011). */
export class PrismaNumberGenerator implements NumberGenerator {
  constructor(private readonly prisma: PrismaClient) {}

  async next(prefix: string): Promise<string> {
    // upsert atomique : crée le compteur (prochain = 2, on utilise 1) ou l'incrémente.
    const row = await this.prisma.sysNumber.upsert({
      where: { prefix },
      create: { prefix, next: 2 },
      update: { next: { increment: 1 } },
    });
    const value = row.next - 1;
    return `${prefix}${String(value).padStart(SEQUENCE_WIDTH, '0')}`;
  }
}
