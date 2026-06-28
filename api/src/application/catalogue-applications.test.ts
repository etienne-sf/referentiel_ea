import { describe, it, expect } from 'vitest';
import { creerCatalogueApplications } from './catalogue-applications.js';
import { RepositoryApplicationsEnMemoire } from '../adapters/outbound/persistence/in-memory-application-repository.js';
import { InMemorySequenceCounter } from '../adapters/outbound/persistence/in-memory-sequence-counter.js';
import { ErreurValidation } from '../domain/errors.js';
import {
  CRITICITES,
  NOMBRES_UTILISATEURS,
  type CriticiteMetier,
  type NombreUtilisateurs,
  type StatutCycleDeVie,
} from '../domain/application.js';

function creerCatalogueDeTest() {
  let compteur = 0;
  return creerCatalogueApplications({
    repository: new RepositoryApplicationsEnMemoire(),
    genererId: () => `app-${++compteur}`,
    counter: new InMemorySequenceCounter(),
  });
}

const obligatoiresValides = {
  nom: 'CRM commercial',
  responsableMetier: 'Jean Dupont',
  statut: 'En service' as StatutCycleDeVie,
};

describe('Catalogue des applications', () => {
  it('créer une application avec ses champs obligatoires la rend récupérable par son identifiant', async () => {
    const catalogue = creerCatalogueDeTest();

    const creee = await catalogue.creerApplication({ ...obligatoiresValides });
    expect(creee.id).toBe('app-1');

    const relue = await catalogue.applicationParId('app-1');
    expect(relue).toEqual({
      id: 'app-1',
      number: 'APP000001',
      sysModCount: 0,
      nom: 'CRM commercial',
      responsableMetier: 'Jean Dupont',
      statut: 'En service',
    });
  });

  it('refuse la création sans nom', async () => {
    const catalogue = creerCatalogueDeTest();
    const promesse = catalogue.creerApplication({ ...obligatoiresValides, nom: '   ' });
    await expect(promesse).rejects.toBeInstanceOf(ErreurValidation);
    await expect(promesse).rejects.toMatchObject({
      violations: expect.arrayContaining([expect.stringMatching(/nom/i)]),
    });
  });

  it('refuse la création sans responsable métier', async () => {
    const catalogue = creerCatalogueDeTest();
    const promesse = catalogue.creerApplication({ ...obligatoiresValides, responsableMetier: '' });
    await expect(promesse).rejects.toMatchObject({
      violations: expect.arrayContaining([expect.stringMatching(/responsable métier/i)]),
    });
  });

  it('refuse un statut hors de la liste fermée', async () => {
    const catalogue = creerCatalogueDeTest();
    const promesse = catalogue.creerApplication({
      ...obligatoiresValides,
      statut: 'Pas un statut' as StatutCycleDeVie,
    });
    await expect(promesse).rejects.toMatchObject({
      violations: expect.arrayContaining([expect.stringMatching(/statut/i)]),
    });
  });

  it('enregistre et relit les champs optionnels fournis', async () => {
    const catalogue = creerCatalogueDeTest();
    const optionnels = {
      descriptionCourte: 'Gestion de la relation client',
      criticiteMetier: CRITICITES[0],
      techno: 'Java/Spring',
      nombreUtilisateurs: NOMBRES_UTILISATEURS[2],
      urlProd: 'https://crm.example.com',
      chefDeProjet: 'Marie Martin',
    };

    const creee = await catalogue.creerApplication({ ...obligatoiresValides, ...optionnels });
    const relue = await catalogue.applicationParId(creee.id);

    expect(relue).toEqual({
      id: creee.id,
      number: creee.number,
      sysModCount: creee.sysModCount,
      ...obligatoiresValides,
      ...optionnels,
    });
  });

  it('refuse une criticité hors de la liste fermée', async () => {
    const catalogue = creerCatalogueDeTest();
    const promesse = catalogue.creerApplication({
      ...obligatoiresValides,
      criticiteMetier: 'Vitale' as CriticiteMetier,
    });
    await expect(promesse).rejects.toMatchObject({
      violations: expect.arrayContaining([expect.stringMatching(/criticité/i)]),
    });
  });

  it("refuse un nombre d'utilisateurs hors de la liste fermée", async () => {
    const catalogue = creerCatalogueDeTest();
    const promesse = catalogue.creerApplication({
      ...obligatoiresValides,
      nombreUtilisateurs: 'beaucoup' as NombreUtilisateurs,
    });
    await expect(promesse).rejects.toMatchObject({
      violations: expect.arrayContaining([expect.stringMatching(/utilisateurs/i)]),
    });
  });

  it('renvoie « introuvable » pour un identifiant inexistant', async () => {
    const catalogue = creerCatalogueDeTest();
    expect(await catalogue.applicationParId('inexistant')).toBeUndefined();
  });

  it('liste les applications créées', async () => {
    const catalogue = creerCatalogueDeTest();
    await catalogue.creerApplication({ ...obligatoiresValides, nom: 'CRM commercial' });
    await catalogue.creerApplication({ ...obligatoiresValides, nom: 'Outil de paie' });

    const toutes = await catalogue.listerApplications();

    expect(toutes.map((a) => a.nom).sort()).toEqual(['CRM commercial', 'Outil de paie']);
  });

  it('modifie une application existante', async () => {
    const catalogue = creerCatalogueDeTest();
    const creee = await catalogue.creerApplication({ ...obligatoiresValides, nom: 'Ancien nom' });

    const modifiee = await catalogue.modifierApplication(creee.id, {
      ...obligatoiresValides,
      nom: 'Nouveau nom',
      statut: 'En décommissionnement',
    });

    expect(modifiee).toMatchObject({
      id: creee.id,
      nom: 'Nouveau nom',
      statut: 'En décommissionnement',
    });
    const relue = await catalogue.applicationParId(creee.id);
    expect(relue?.nom).toBe('Nouveau nom');
  });

  it('refuse une modification invalide', async () => {
    const catalogue = creerCatalogueDeTest();
    const creee = await catalogue.creerApplication({ ...obligatoiresValides });

    const promesse = catalogue.modifierApplication(creee.id, { ...obligatoiresValides, nom: '' });

    await expect(promesse).rejects.toBeInstanceOf(ErreurValidation);
  });

  it('chaque modification incrémente le numéro de version (sysModCount)', async () => {
    const catalogue = creerCatalogueDeTest();
    const creee = await catalogue.creerApplication({ ...obligatoiresValides });
    expect(creee.sysModCount).toBe(0);

    const v1 = await catalogue.modifierApplication(creee.id, { ...obligatoiresValides, nom: 'V1' });
    expect(v1.sysModCount).toBe(1);

    const v2 = await catalogue.modifierApplication(creee.id, { ...obligatoiresValides, nom: 'V2' });
    expect(v2.sysModCount).toBe(2);
  });
});

describe('Page des applications (tri / filtre / pagination)', () => {
  async function catalogueAvec(noms: string[]) {
    const catalogue = creerCatalogueDeTest();
    for (const nom of noms) {
      await catalogue.creerApplication({ ...obligatoiresValides, nom });
    }
    return catalogue;
  }

  it('pagine et renvoie le total', async () => {
    const catalogue = await catalogueAvec(['A', 'B', 'C', 'D', 'E']);
    const page = await catalogue.listerPageApplications({
      pagination: { page: 2, perPage: 2 },
      sort: [{ field: 'nom', order: 'ASC' }],
      filters: [],
    });
    expect(page.total).toBe(5);
    expect(page.items.map((a) => a.nom)).toEqual(['C', 'D']);
  });

  it('trie par colonne, ordre décroissant', async () => {
    const catalogue = await catalogueAvec(['Beta', 'Alpha', 'Gamma']);
    const page = await catalogue.listerPageApplications({
      pagination: { page: 1, perPage: 10 },
      sort: [{ field: 'nom', order: 'DESC' }],
      filters: [],
    });
    expect(page.items.map((a) => a.nom)).toEqual(['Gamma', 'Beta', 'Alpha']);
  });

  it('filtre « contient » (insensible à la casse)', async () => {
    const catalogue = await catalogueAvec(['CRM commercial', 'Outil de paie', 'Portail RH']);
    const page = await catalogue.listerPageApplications({
      pagination: { page: 1, perPage: 10 },
      sort: [],
      filters: [{ field: 'nom', operator: 'CONTAINS', value: 'rm' }],
    });
    expect(page.items.map((a) => a.nom)).toEqual(['CRM commercial']);
  });

  it('filtre « commence par »', async () => {
    const catalogue = await catalogueAvec(['Portail RH', 'Portfolio', 'CRM']);
    const page = await catalogue.listerPageApplications({
      pagination: { page: 1, perPage: 10 },
      sort: [{ field: 'nom', order: 'ASC' }],
      filters: [{ field: 'nom', operator: 'STARTS_WITH', value: 'Port' }],
    });
    expect(page.items.map((a) => a.nom)).toEqual(['Portail RH', 'Portfolio']);
  });
});
