import { describe, it, expect } from 'vitest';
import { creerCatalogueApplications } from './catalogue-applications.js';
import { RepositoryApplicationsEnMemoire } from '../adapters/outbound/persistence/in-memory-application-repository.js';

describe('Catalogue des applications', () => {
  it("créer une application avec ses champs obligatoires la rend récupérable par son identifiant", async () => {
    const repository = new RepositoryApplicationsEnMemoire();
    const catalogue = creerCatalogueApplications({
      repository,
      genererId: () => 'app-1',
    });

    const creee = await catalogue.creerApplication({
      nom: 'CRM commercial',
      responsableMetier: 'Jean Dupont',
      statut: 'En service',
    });

    expect(creee.id).toBe('app-1');

    const relue = await catalogue.applicationParId('app-1');
    expect(relue).toEqual({
      id: 'app-1',
      nom: 'CRM commercial',
      responsableMetier: 'Jean Dupont',
      statut: 'En service',
    });
  });
});
