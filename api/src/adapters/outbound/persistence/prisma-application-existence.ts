import type { PrismaClient } from '@prisma/client';
import type { ApplicationExistence } from '../../../domain/ports/application-existence.js';

export class PrismaApplicationExistence implements ApplicationExistence {
  constructor(private readonly prisma: PrismaClient) {}

  async exists(applicationId: string): Promise<boolean> {
    const row = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true },
    });
    return row !== null;
  }
}
