import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  Application,
  CriticiteMetier,
  NombreUtilisateurs,
  StatutCycleDeVie,
} from '../../../domain/application.js';
import type { ApplicationRepository } from '../../../domain/ports/application-repository.js';
import type {
  FilterCondition,
  ListQuery,
  Page,
  SortItem,
} from '../../../domain/ports/list-query.js';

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

function conditionFor(filter: FilterCondition): Prisma.ApplicationWhereInput | undefined {
  if (!ALLOWED_FIELDS.has(filter.field)) return undefined;
  const field = filter.field;
  const value = filter.value ?? '';
  switch (filter.operator) {
    case 'CONTAINS':
      return { [field]: { contains: value, mode: 'insensitive' } } as Prisma.ApplicationWhereInput;
    case 'EQUALS':
      return { [field]: { equals: value, mode: 'insensitive' } } as Prisma.ApplicationWhereInput;
    case 'STARTS_WITH':
      return {
        [field]: { startsWith: value, mode: 'insensitive' },
      } as Prisma.ApplicationWhereInput;
    case 'ENDS_WITH':
      return { [field]: { endsWith: value, mode: 'insensitive' } } as Prisma.ApplicationWhereInput;
    case 'IS_EMPTY':
      return { [field]: null } as Prisma.ApplicationWhereInput;
    case 'IS_NOT_EMPTY':
      return { NOT: { [field]: null } } as Prisma.ApplicationWhereInput;
  }
}

function whereFrom(filters: readonly FilterCondition[]): Prisma.ApplicationWhereInput {
  const conditions = filters
    .map(conditionFor)
    .filter((condition): condition is Prisma.ApplicationWhereInput => condition !== undefined);
  return conditions.length > 0 ? { AND: conditions } : {};
}

function orderByFrom(sort: readonly SortItem[]): Prisma.ApplicationOrderByWithRelationInput[] {
  return sort
    .filter((item) => ALLOWED_FIELDS.has(item.field))
    .map(
      (item) =>
        ({
          [item.field]: item.order === 'DESC' ? 'desc' : 'asc',
        }) as Prisma.ApplicationOrderByWithRelationInput,
    );
}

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
    const where = whereFrom(query.filters);
    const orderBy = orderByFrom(query.sort);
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
