import SchemaBuilder from '@pothos/core';
import { GraphQLError } from 'graphql';
import {
  type Application,
  type CriticiteMetier,
  type NombreUtilisateurs,
  type StatutCycleDeVie,
} from '../../../domain/application.js';
import { ErreurValidation } from '../../../domain/errors.js';
import type {
  FilterOperator,
  ListQuery,
  Page,
  SortOrder,
} from '../../../domain/ports/list-query.js';
import type {
  CatalogueApplications,
  DonneesApplication,
} from '../../../application/catalogue-applications.js';
import type {
  CapabilityCatalog,
  CapabilityInput as CapabilityInputData,
} from '../../../application/capability-catalog.js';
import type {
  ApplicationCapabilityCoverage,
  CoverageEntry,
} from '../../../application/application-capability-coverage.js';
import type { Capability } from '../../../domain/capability.js';

export interface ContexteGraphQL {
  readonly catalogue: CatalogueApplications;
  readonly capabilityCatalog: CapabilityCatalog;
  readonly coverage: ApplicationCapabilityCoverage;
}

interface EntreeApplication {
  nom: string;
  responsableMetier: string;
  statut: string;
  descriptionCourte?: string | null | undefined;
  criticiteMetier?: string | null | undefined;
  techno?: string | null | undefined;
  nombreUtilisateurs?: string | null | undefined;
  urlProd?: string | null | undefined;
  chefDeProjet?: string | null | undefined;
}

const builder = new SchemaBuilder<{ Context: ContexteGraphQL }>({});

/** Traduit les erreurs du domaine en erreurs de transport GraphQL (adapter entrant). */
async function traduireErreurs<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (erreur) {
    if (erreur instanceof ErreurValidation) {
      throw new GraphQLError(erreur.message, {
        extensions: { code: 'VALIDATION', violations: erreur.violations },
      });
    }
    throw erreur;
  }
}

/** Mappe une entrée GraphQL vers les données du domaine (champs vides omis). */
function versDonnees(input: EntreeApplication): DonneesApplication {
  return {
    nom: input.nom,
    responsableMetier: input.responsableMetier,
    statut: input.statut as StatutCycleDeVie,
    ...(input.descriptionCourte != null && { descriptionCourte: input.descriptionCourte }),
    ...(input.criticiteMetier != null && {
      criticiteMetier: input.criticiteMetier as CriticiteMetier,
    }),
    ...(input.techno != null && { techno: input.techno }),
    ...(input.nombreUtilisateurs != null && {
      nombreUtilisateurs: input.nombreUtilisateurs as NombreUtilisateurs,
    }),
    ...(input.urlProd != null && { urlProd: input.urlProd }),
    ...(input.chefDeProjet != null && { chefDeProjet: input.chefDeProjet }),
  };
}

const ApplicationType = builder.objectRef<Application>('Application').implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    number: t.exposeString('number'),
    nom: t.exposeString('nom'),
    statut: t.exposeString('statut'),
    responsableMetier: t.exposeString('responsableMetier'),
    descriptionCourte: t.exposeString('descriptionCourte', { nullable: true }),
    criticiteMetier: t.exposeString('criticiteMetier', { nullable: true }),
    techno: t.exposeString('techno', { nullable: true }),
    nombreUtilisateurs: t.exposeString('nombreUtilisateurs', { nullable: true }),
    urlProd: t.exposeString('urlProd', { nullable: true }),
    chefDeProjet: t.exposeString('chefDeProjet', { nullable: true }),
    sysModCount: t.exposeInt('sysModCount'),
  }),
});

const ApplicationInput = builder.inputType('ApplicationInput', {
  fields: (t) => ({
    nom: t.string({ required: true }),
    responsableMetier: t.string({ required: true }),
    statut: t.string({ required: true }),
    descriptionCourte: t.string({ required: false }),
    criticiteMetier: t.string({ required: false }),
    techno: t.string({ required: false }),
    nombreUtilisateurs: t.string({ required: false }),
    urlProd: t.string({ required: false }),
    chefDeProjet: t.string({ required: false }),
  }),
});

builder.queryType({
  fields: (t) => ({
    applications: t.field({
      type: [ApplicationType],
      resolve: (_root, _args, ctx) => ctx.catalogue.listerApplications(),
    }),
    applicationParId: t.field({
      type: ApplicationType,
      nullable: true,
      args: { id: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) =>
        ctx.catalogue.applicationParId(String(args.id)).then((a) => a ?? null),
    }),
  }),
});

builder.mutationType({
  fields: (t) => ({
    creerApplication: t.field({
      type: ApplicationType,
      args: { input: t.arg({ type: ApplicationInput, required: true }) },
      resolve: (_root, args, ctx) =>
        traduireErreurs(() => ctx.catalogue.creerApplication(versDonnees(args.input))),
    }),
    modifierApplication: t.field({
      type: ApplicationType,
      args: {
        id: t.arg.id({ required: true }),
        input: t.arg({ type: ApplicationInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        traduireErreurs(() =>
          ctx.catalogue.modifierApplication(String(args.id), versDonnees(args.input)),
        ),
    }),
  }),
});

// --- Listes paginées côté serveur (socle technique, ADR 0013) ---

const SortOrderEnum = builder.enumType('SortOrder', { values: ['ASC', 'DESC'] as const });
const FilterOperatorEnum = builder.enumType('FilterOperator', {
  values: ['CONTAINS', 'EQUALS', 'STARTS_WITH', 'ENDS_WITH', 'IS_EMPTY', 'IS_NOT_EMPTY'] as const,
});

const PaginationInput = builder.inputType('PaginationInput', {
  fields: (t) => ({
    page: t.int({ required: true }),
    perPage: t.int({ required: true }),
  }),
});

const SortItemInput = builder.inputType('SortItemInput', {
  fields: (t) => ({
    field: t.string({ required: true }),
    order: t.field({ type: SortOrderEnum, required: true }),
  }),
});

const FilterConditionInput = builder.inputType('FilterConditionInput', {
  fields: (t) => ({
    field: t.string({ required: true }),
    operator: t.field({ type: FilterOperatorEnum, required: true }),
    value: t.string({ required: false }),
  }),
});

/** Arguments GraphQL d'une page → contrat de liste du domaine (ADR 0013). */
function toListQuery(args: {
  pagination: { page: number; perPage: number };
  sort?: readonly { field: string; order: string }[] | null | undefined;
  filter?:
    | readonly { field: string; operator: string; value?: string | null | undefined }[]
    | null
    | undefined;
}): ListQuery {
  return {
    pagination: { page: args.pagination.page, perPage: args.pagination.perPage },
    sort: (args.sort ?? []).map((item) => ({ field: item.field, order: item.order as SortOrder })),
    filters: (args.filter ?? []).map((condition) => ({
      field: condition.field,
      operator: condition.operator as FilterOperator,
      ...(condition.value != null && { value: condition.value }),
    })),
  };
}

const ApplicationPageType = builder.objectRef<Page<Application>>('ApplicationPage').implement({
  fields: (t) => ({
    items: t.field({ type: [ApplicationType], resolve: (page) => [...page.items] }),
    total: t.exposeInt('total'),
  }),
});

builder.queryFields((t) => ({
  applicationsPage: t.field({
    type: ApplicationPageType,
    args: {
      pagination: t.arg({ type: PaginationInput, required: true }),
      sort: t.arg({ type: [SortItemInput], required: false }),
      filter: t.arg({ type: [FilterConditionInput], required: false }),
    },
    resolve: (_root, args, ctx) => ctx.catalogue.listerPageApplications(toListQuery(args)),
  }),
}));

// --- Capacités métier (anglais) ---

const CapabilityType = builder.objectRef<Capability>('Capability').implement({
  fields: (t) => ({
    sysId: t.exposeID('sysId'),
    number: t.exposeString('number'),
    name: t.exposeString('name'),
    description: t.exposeString('description', { nullable: true }),
    parentId: t.exposeID('parentId', { nullable: true }),
    parentName: t.string({
      nullable: true,
      resolve: async (capability, _args, ctx) =>
        capability.parentId === undefined
          ? null
          : ((await ctx.capabilityCatalog.capabilityById(capability.parentId))?.name ?? null),
    }),
    sysModCount: t.exposeInt('sysModCount'),
    sysCreatedOn: t.string({ resolve: (capability) => capability.sysCreatedOn.toISOString() }),
    sysUpdatedOn: t.string({ resolve: (capability) => capability.sysUpdatedOn.toISOString() }),
    applicationIds: t.field({
      type: ['ID'],
      resolve: (capability, _args, ctx) =>
        ctx.coverage.applicationIdsForCapability(capability.sysId),
    }),
  }),
});

const CapabilityInput = builder.inputType('CapabilityInput', {
  fields: (t) => ({
    name: t.string({ required: true }),
    description: t.string({ required: false }),
    parentId: t.id({ required: false }),
  }),
});

const CoverageEntryType = builder.objectRef<CoverageEntry>('CoverageEntry').implement({
  fields: (t) => ({
    capability: t.field({ type: CapabilityType, resolve: (entry) => entry.capability }),
    applicationCount: t.exposeInt('applicationCount'),
    gap: t.boolean({ resolve: (entry) => entry.applicationCount === 0 }),
  }),
});

const CoveragePageType = builder.objectRef<Page<CoverageEntry>>('CoveragePage').implement({
  fields: (t) => ({
    items: t.field({ type: [CoverageEntryType], resolve: (page) => [...page.items] }),
    total: t.exposeInt('total'),
  }),
});

function toCapabilityInput(input: {
  name: string;
  description?: string | null | undefined;
  parentId?: string | null | undefined;
}): CapabilityInputData {
  return {
    name: input.name,
    ...(input.description != null && { description: input.description }),
    ...(input.parentId != null && { parentId: input.parentId }),
  };
}

const CapabilityPageType = builder.objectRef<Page<Capability>>('CapabilityPage').implement({
  fields: (t) => ({
    items: t.field({ type: [CapabilityType], resolve: (page) => [...page.items] }),
    total: t.exposeInt('total'),
  }),
});

builder.queryFields((t) => ({
  capabilitiesPage: t.field({
    type: CapabilityPageType,
    args: {
      pagination: t.arg({ type: PaginationInput, required: true }),
      sort: t.arg({ type: [SortItemInput], required: false }),
      filter: t.arg({ type: [FilterConditionInput], required: false }),
    },
    resolve: (_root, args, ctx) => ctx.capabilityCatalog.listCapabilitiesPage(toListQuery(args)),
  }),
  capabilities: t.field({
    type: [CapabilityType],
    resolve: (_root, _args, ctx) => ctx.capabilityCatalog.listCapabilities(),
  }),
  capabilityById: t.field({
    type: CapabilityType,
    nullable: true,
    args: { sysId: t.arg.id({ required: true }) },
    resolve: (_root, args, ctx) =>
      ctx.capabilityCatalog
        .capabilityById(String(args.sysId))
        .then((capability) => capability ?? null),
  }),
  coveragePage: t.field({
    type: CoveragePageType,
    args: {
      pagination: t.arg({ type: PaginationInput, required: true }),
      sort: t.arg({ type: [SortItemInput], required: false }),
      filter: t.arg({ type: [FilterConditionInput], required: false }),
    },
    resolve: (_root, args, ctx) => ctx.coverage.coveragePage(toListQuery(args)),
  }),
  coverage: t.field({
    type: [CoverageEntryType],
    resolve: (_root, _args, ctx) => ctx.coverage.coverage(),
  }),
  gaps: t.field({
    type: [CapabilityType],
    resolve: (_root, _args, ctx) => ctx.coverage.gaps(),
  }),
}));

builder.mutationFields((t) => ({
  createCapability: t.field({
    type: CapabilityType,
    args: { input: t.arg({ type: CapabilityInput, required: true }) },
    resolve: (_root, args, ctx) =>
      traduireErreurs(() => ctx.capabilityCatalog.createCapability(toCapabilityInput(args.input))),
  }),
  updateCapability: t.field({
    type: CapabilityType,
    args: {
      sysId: t.arg.id({ required: true }),
      input: t.arg({ type: CapabilityInput, required: true }),
    },
    resolve: (_root, args, ctx) =>
      traduireErreurs(() =>
        ctx.capabilityCatalog.updateCapability(String(args.sysId), toCapabilityInput(args.input)),
      ),
  }),
  linkApplicationToCapability: t.boolean({
    args: {
      applicationId: t.arg.id({ required: true }),
      capabilityId: t.arg.id({ required: true }),
    },
    resolve: (_root, args, ctx) =>
      traduireErreurs(async () => {
        await ctx.coverage.linkApplicationToCapability(
          String(args.applicationId),
          String(args.capabilityId),
        );
        return true;
      }),
  }),
  unlinkApplicationToCapability: t.boolean({
    args: {
      applicationId: t.arg.id({ required: true }),
      capabilityId: t.arg.id({ required: true }),
    },
    resolve: (_root, args, ctx) =>
      traduireErreurs(async () => {
        await ctx.coverage.unlinkApplicationToCapability(
          String(args.applicationId),
          String(args.capabilityId),
        );
        return true;
      }),
  }),
}));

export const schema = builder.toSchema();
