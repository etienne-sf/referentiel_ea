import {
  CRITICITES,
  NOMBRES_UTILISATEURS,
  STATUTS,
  type Application,
  type CriticiteMetier,
  type NombreUtilisateurs,
  type StatutCycleDeVie,
} from '../domain/application.js';
import { ErreurValidation } from '../domain/errors.js';
import type { ApplicationRepository } from '../domain/ports/application-repository.js';
import type { ListQuery, Page } from '../domain/ports/list-query.js';
import type { SequenceCounter } from '../domain/ports/sequence-counter.js';

// Numéro fonctionnel linéaire (donnée non hiérarchique, ADR 0011) : APP000001.
const APPLICATION_PREFIX = 'APP';
const SEQUENCE_WIDTH = 6;

export interface DonneesApplication {
  readonly nom: string;
  readonly responsableMetier: string;
  readonly statut: StatutCycleDeVie;
  readonly descriptionCourte?: string;
  readonly criticiteMetier?: CriticiteMetier;
  readonly techno?: string;
  readonly nombreUtilisateurs?: NombreUtilisateurs;
  readonly urlProd?: string;
  readonly chefDeProjet?: string;
}

export interface DependancesCatalogue {
  readonly repository: ApplicationRepository;
  readonly genererId: () => string;
  readonly counter: SequenceCounter;
}

export interface CatalogueApplications {
  creerApplication(donnees: DonneesApplication): Promise<Application>;
  modifierApplication(id: string, donnees: DonneesApplication): Promise<Application>;
  applicationParId(id: string): Promise<Application | undefined>;
  listerApplications(): Promise<readonly Application[]>;
  listerPageApplications(query: ListQuery): Promise<Page<Application>>;
}

function valider(donnees: DonneesApplication): void {
  const violations: string[] = [];

  if (!donnees.nom?.trim()) {
    violations.push('Le nom est obligatoire.');
  }
  if (!donnees.responsableMetier?.trim()) {
    violations.push('Le responsable métier est obligatoire.');
  }
  if (!STATUTS.includes(donnees.statut)) {
    violations.push(`Le statut « ${donnees.statut} » n'appartient pas à la liste autorisée.`);
  }
  if (donnees.criticiteMetier !== undefined && !CRITICITES.includes(donnees.criticiteMetier)) {
    violations.push(
      `La criticité « ${donnees.criticiteMetier} » n'appartient pas à la liste autorisée.`,
    );
  }
  if (
    donnees.nombreUtilisateurs !== undefined &&
    !NOMBRES_UTILISATEURS.includes(donnees.nombreUtilisateurs)
  ) {
    violations.push(
      `Le nombre d'utilisateurs « ${donnees.nombreUtilisateurs} » n'appartient pas à la liste autorisée.`,
    );
  }

  if (violations.length > 0) {
    throw new ErreurValidation(violations);
  }
}

function construire(
  id: string,
  numero: string,
  sysModCount: number,
  donnees: DonneesApplication,
): Application {
  return {
    id,
    number: numero,
    sysModCount,
    nom: donnees.nom,
    statut: donnees.statut,
    responsableMetier: donnees.responsableMetier,
    ...(donnees.descriptionCourte !== undefined && {
      descriptionCourte: donnees.descriptionCourte,
    }),
    ...(donnees.criticiteMetier !== undefined && { criticiteMetier: donnees.criticiteMetier }),
    ...(donnees.techno !== undefined && { techno: donnees.techno }),
    ...(donnees.nombreUtilisateurs !== undefined && {
      nombreUtilisateurs: donnees.nombreUtilisateurs,
    }),
    ...(donnees.urlProd !== undefined && { urlProd: donnees.urlProd }),
    ...(donnees.chefDeProjet !== undefined && { chefDeProjet: donnees.chefDeProjet }),
  };
}

export function creerCatalogueApplications(deps: DependancesCatalogue): CatalogueApplications {
  return {
    async creerApplication(donnees) {
      valider(donnees);
      const sequence = await deps.counter.next(APPLICATION_PREFIX);
      const numero = `${APPLICATION_PREFIX}${String(sequence).padStart(SEQUENCE_WIDTH, '0')}`;
      const application = construire(deps.genererId(), numero, 0, donnees);
      await deps.repository.enregistrer(application);
      return application;
    },

    async modifierApplication(id, donnees) {
      valider(donnees);
      const existante = await deps.repository.parId(id);
      if (existante === undefined) {
        throw new ErreurValidation([`L'application « ${id} » n'existe pas.`]);
      }
      // Toute modification incrémente le numéro de version (ADR 0011).
      const application = construire(id, existante.number, existante.sysModCount + 1, donnees);
      await deps.repository.mettreAJour(application);
      return application;
    },

    async applicationParId(id) {
      return deps.repository.parId(id);
    },

    async listerApplications() {
      return deps.repository.tous();
    },

    async listerPageApplications(query) {
      return deps.repository.page(query);
    },
  };
}
