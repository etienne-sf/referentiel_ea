import SchemaBuilder from '@pothos/core';
import { GraphQLError } from 'graphql';
import type {
  Application,
  CriticiteMetier,
  NombreUtilisateurs,
  StatutCycleDeVie,
} from '../../../domain/application.js';
import { ErreurValidation } from '../../../domain/errors.js';
import type { CatalogueApplications } from '../../../application/catalogue-applications.js';

export interface ContexteGraphQL {
  readonly catalogue: CatalogueApplications;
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

const ApplicationType = builder.objectRef<Application>('Application').implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    nom: t.exposeString('nom'),
    statut: t.exposeString('statut'),
    responsableMetier: t.exposeString('responsableMetier'),
    descriptionCourte: t.exposeString('descriptionCourte', { nullable: true }),
    criticiteMetier: t.exposeString('criticiteMetier', { nullable: true }),
    techno: t.exposeString('techno', { nullable: true }),
    nombreUtilisateurs: t.exposeString('nombreUtilisateurs', { nullable: true }),
    urlProd: t.exposeString('urlProd', { nullable: true }),
    chefDeProjet: t.exposeString('chefDeProjet', { nullable: true }),
  }),
});

const CreerApplicationInput = builder.inputType('CreerApplicationInput', {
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
      args: { input: t.arg({ type: CreerApplicationInput, required: true }) },
      resolve: (_root, args, ctx) => {
        const { input } = args;
        return traduireErreurs(() =>
          ctx.catalogue.creerApplication({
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
          }),
        );
      },
    }),
  }),
});

export const schema = builder.toSchema();
