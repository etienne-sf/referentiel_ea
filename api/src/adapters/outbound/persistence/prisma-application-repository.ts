import type { PrismaClient } from '@prisma/client';
import type {
  Application,
  CriticiteMetier,
  NombreUtilisateurs,
  StatutCycleDeVie,
} from '../../../domain/application.js';
import type { ApplicationRepository } from '../../../domain/ports/application-repository.js';

interface LigneApplication {
  id: string;
  nom: string;
  statut: string;
  responsableMetier: string;
  descriptionCourte: string | null;
  criticiteMetier: string | null;
  techno: string | null;
  nombreUtilisateurs: string | null;
  urlProd: string | null;
  chefDeProjet: string | null;
}

function versDomaine(ligne: LigneApplication): Application {
  return {
    id: ligne.id,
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
  };
}

function versColonnes(application: Application) {
  return {
    nom: application.nom,
    statut: application.statut,
    responsableMetier: application.responsableMetier,
    descriptionCourte: application.descriptionCourte ?? null,
    criticiteMetier: application.criticiteMetier ?? null,
    techno: application.techno ?? null,
    nombreUtilisateurs: application.nombreUtilisateurs ?? null,
    urlProd: application.urlProd ?? null,
    chefDeProjet: application.chefDeProjet ?? null,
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
}
