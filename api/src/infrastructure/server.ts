import { randomUUID } from 'node:crypto';
import { createYoga } from 'graphql-yoga';
import { GraphQLError } from 'graphql';
import type { PrismaClient } from '@prisma/client';
import { creerCatalogueApplications } from '../application/catalogue-applications.js';
import { RepositoryApplicationsPrisma } from '../adapters/outbound/persistence/prisma-application-repository.js';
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
  });

  return createYoga({
    schema,
    context: (): ContexteGraphQL => ({ catalogue }),
    maskedErrors: { maskError: masquerErreur },
    cors: { origin: '*' },
  });
}
