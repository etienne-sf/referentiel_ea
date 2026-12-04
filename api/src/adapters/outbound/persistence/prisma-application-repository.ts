import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  Application,
  CriticiteMetier,
  NombreUtilisateurs,
  StatutCycleDeVie,
} from '../../../domain/application.js';
import type { ApplicationRepository } from '../../../domain/ports/application-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { orderByFrom, whereFrom } from './prisma-list-query.js';

// Champs autorisés au tri / filtre (anti-injection de champ arbitraire).
const ALLOWED_FIELDS = new Set([
  'number',
  'nom',
  'statut',
  'responsableMetier',
  'descriptionCourte',
  'criticiteMetier',
  'techno',
  'nombreUtilisateurs',
  'urlProd',
  'chefDeProjet',
]);

interface LigneApplication {
  id: string;
  number: string;
  nom: string;
  statut: string;
  responsableMetier: string;
  descriptionCourte: string | null;
  criticiteMetier: string | null;
  techno: string | null;
  nombreUtilisateurs: string | null;
  urlProd: string | null;
  chefDeProjet: string | null;
  sys_mod_count: number;
}

function versDomaine(ligne: LigneApplication): Application {
  return {
    id: ligne.id,
    number: ligne.number,
    nom: ligne.nom,
    statut: ligne.statut as StatutCycleDeVie,
    responsableMetier: ligne.responsableMetier,
    ...(ligne.descriptionCourte !== null && { descriptionCourte: ligne.descriptionCourte }),
    ...(ligne.criticiteMetier !== null && {
      criticiteMetier: ligne.criticiteMetier as CriticiteMetier,
    }),
    ...(ligne.techno !== null && { techno: ligne.techno }),
    ...(ligne.nombreUtilisateurs !== null && {
      nombreUtilisateurs: ligne.nombreUtilisateurs as NombreUtilisateurs,
    }),
    ...(ligne.urlProd !== null && { urlProd: ligne.urlProd }),
    ...(ligne.chefDeProjet !== null && { chefDeProjet: ligne.chefDeProjet }),
    sysModCount: ligne.sys_mod_count,
  };
}

function versColonnes(application: Application) {
  return {
    number: application.number,
    nom: application.nom,
    statut: application.statut,
    responsableMetier: application.responsableMetier,
    descriptionCourte: application.descriptionCourte ?? null,
    criticiteMetier: application.criticiteMetier ?? null,
    techno: application.techno ?? null,
    nombreUtilisateurs: application.nombreUtilisateurs ?? null,
    urlProd: application.urlProd ?? null,
    chefDeProjet: application.chefDeProjet ?? null,
    sys_mod_count: application.sysModCount,
  };
}

export class RepositoryApplicationsPrisma implements ApplicationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async enregistrer(application: Application): Promise<void> {
    await this.prisma.application.create({
      data: { id: application.id, ...versColonnes(application) },
    });
  }

  async mettreAJour(application: Application): Promise<void> {
    await this.prisma.application.update({
      where: { id: application.id },
      data: versColonnes(application),
    });
  }

  async parId(id: string): Promise<Application | undefined> {
    const ligne = await this.prisma.application.findUnique({ where: { id } });
    return ligne === null ? undefined : versDomaine(ligne);
  }

  async tous(): Promise<readonly Application[]> {
    const lignes = await this.prisma.application.findMany({ orderBy: { nom: 'asc' } });
    return lignes.map(versDomaine);
  }

  async page(query: ListQuery): Promise<Page<Application>> {
    const where = whereFrom(query.filters, ALLOWED_FIELDS) as Prisma.ApplicationWhereInput;
    const orderBy = orderByFrom(
      query.sort,
      ALLOWED_FIELDS,
    ) as Prisma.ApplicationOrderByWithRelationInput[];
    const [lignes, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: orderBy.length > 0 ? orderBy : [{ nom: 'asc' }],
        skip: (query.pagination.page - 1) * query.pagination.perPage,
        take: query.pagination.perPage,
      }),
      this.prisma.application.count({ where }),
    ]);
    return { items: lignes.map(versDomaine), total };
  }
}
