import { randomUUID } from 'node:crypto';
import { createYoga } from 'graphql-yoga';
import { GraphQLError } from 'graphql';
import type { PrismaClient } from '@prisma/client';
import { creerCatalogueApplications } from '../application/catalogue-applications.js';
import { createCapabilityCatalog } from '../application/capability-catalog.js';
import { createApplicationCapabilityCoverage } from '../application/application-capability-coverage.js';
import { RepositoryApplicationsPrisma } from '../adapters/outbound/persistence/prisma-application-repository.js';
import { PrismaCapabilityRepository } from '../adapters/outbound/persistence/prisma-capability-repository.js';
import { PrismaSequenceCounter } from '../adapters/outbound/persistence/prisma-sequence-counter.js';
import { PrismaCoverageRepository } from '../adapters/outbound/persistence/prisma-coverage-repository.js';
import { PrismaApplicationExistence } from '../adapters/outbound/persistence/prisma-application-existence.js';
import { schema, type ContexteGraphQL } from '../adapters/inbound/graphql/schema.js';

interface AvecCode {
  readonly extensions?: { readonly code?: unknown };
  readonly originalError?: { readonly extensions?: { readonly code?: unknown } };
}

/** Laisse passer les erreurs métier attendues (code VALIDATION), masque le reste. */
function masquerErreur(error: unknown, message: string): GraphQLError {
  const e = error as AvecCode;
  const code = e?.extensions?.code ?? e?.originalError?.extensions?.code;
  if (code === 'VALIDATION') {
    return error as GraphQLError;
  }
  return new GraphQLError(message);
}

/** Assemble le serveur GraphQL (Yoga) avec un catalogue adossé à PostgreSQL. */
export function creerServeur(prisma: PrismaClient) {
  const catalogue = creerCatalogueApplications({
    repository: new RepositoryApplicationsPrisma(prisma),
    genererId: () => randomUUID(),
    counter: new PrismaSequenceCounter(prisma),
  });

  const capabilityRepository = new PrismaCapabilityRepository(prisma);
  const capabilityCatalog = createCapabilityCatalog({
    repository: capabilityRepository,
    counter: new PrismaSequenceCounter(prisma),
    generateSysId: () => randomUUID(),
    now: () => new Date(),
  });
  const coverage = createApplicationCapabilityCoverage({
    capabilityRepository,
    coverageRepository: new PrismaCoverageRepository(prisma, () => new Date()),
    applicationExistence: new PrismaApplicationExistence(prisma),
  });

  return createYoga({
    schema,
    context: (): ContexteGraphQL => ({ catalogue, capabilityCatalog, coverage }),
    maskedErrors: { maskError: masquerErreur },
    cors: { origin: '*' },
  });
}
