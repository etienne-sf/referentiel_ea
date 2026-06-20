import type { Application, StatutCycleDeVie } from '../domain/application.js';
import type { ApplicationRepository } from '../domain/ports/application-repository.js';

export interface DonneesCreationApplication {
  readonly nom: string;
  readonly responsableMetier: string;
  readonly statut: StatutCycleDeVie;
}

export interface DependancesCatalogue {
  readonly repository: ApplicationRepository;
  readonly genererId: () => string;
}

export interface CatalogueApplications {
  creerApplication(donnees: DonneesCreationApplication): Promise<Application>;
  applicationParId(id: string): Promise<Application | undefined>;
}

export function creerCatalogueApplications(deps: DependancesCatalogue): CatalogueApplications {
  return {
    async creerApplication(donnees) {
      const application: Application = {
        id: deps.genererId(),
        nom: donnees.nom,
        responsableMetier: donnees.responsableMetier,
        statut: donnees.statut,
      };
      await deps.repository.enregistrer(application);
      return application;
    },

    async applicationParId(id) {
      return deps.repository.parId(id);
    },
  };
}
