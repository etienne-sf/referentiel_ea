import { expect, test, type Page } from '@playwright/test';

// Comportements du composant de liste du socle (ADR 0013, socle technique §1),
// communs à toutes les entités.

async function enTetes(page: Page): Promise<string[]> {
  await expect(page.getByRole('columnheader', { name: 'Nom' })).toBeVisible();
  const textes = await page.getByRole('columnheader').allTextContents();
  return textes.map((t) => t.trim()).filter((t) => t.length > 0);
}

async function ajouterCritere(page: Page, colonne: string, operateur: string, valeur: string) {
  await page.getByRole('button', { name: 'Filtrer' }).click();
  await page.getByRole('combobox', { name: 'Colonne' }).click();
  await page.getByRole('option', { name: colonne, exact: true }).click();
  await page.getByRole('combobox', { name: 'Opérateur' }).click();
  await page.getByRole('option', { name: operateur, exact: true }).click();
  // Valeur saisie, ou choisie dans la liste fermée (ex. Statut « est égal à »).
  const saisie = page.getByRole('textbox', { name: 'Valeur' });
  if ((await saisie.count()) > 0) {
    await saisie.fill(valeur);
  } else {
    await page.getByRole('combobox', { name: 'Valeur' }).click();
    await page.getByRole('option', { name: valeur, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Ajouter le critère' }).click();
}

test('les capacités s’éditent en ligne et la modification persiste', async ({ page }) => {
  await page.goto('/#/capabilities');
  await page.getByRole('gridcell', { name: 'Facturation', exact: true }).dblclick();
  await page.getByRole('textbox').fill('Facturation clients');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('gridcell', { name: 'Facturation clients' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('gridcell', { name: 'Facturation clients' })).toBeVisible();
});

test('la liste des capacités affiche le nom du parent', async ({ page }) => {
  await page.goto('/#/capabilities');
  const ligne = page.getByRole('row').filter({ hasText: 'Gestion des prospects' });
  await expect(
    ligne.getByRole('gridcell', { name: 'Gestion de la relation client' }),
  ).toBeVisible();
});

test('un critère de filtre s’affiche au-dessus de la liste et se retire', async ({ page }) => {
  await page.goto('/');
  await ajouterCritere(page, 'Nom', 'contient', 'paie');

  const critere = page.getByText('Nom contient « paie »');
  await expect(critere).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'Outil de paie' })).toBeVisible();
  await expect(page.getByRole('gridcell', { name: /Portail RH/ })).toHaveCount(0);

  await page
    .getByRole('button', { name: 'Retirer le critère Nom contient « paie »', exact: true })
    .click();
  await expect(critere).toHaveCount(0);
  await expect(page.getByRole('gridcell', { name: /Portail RH/ })).toBeVisible();
});

test('plusieurs critères se cumulent (ET)', async ({ page }) => {
  await page.goto('/');
  await ajouterCritere(page, 'Statut', 'est égal à', 'En service');
  await expect(page.getByRole('gridcell', { name: /Portail RH/ })).toHaveCount(0); // « En projet »
  await ajouterCritere(page, 'Nom', 'contient', 'paie');

  await expect(page.getByText('Statut est égal à « En service »')).toBeVisible();
  await expect(page.getByText('Nom contient « paie »')).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'Outil de paie' })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(2); // en-tête + 1 ligne
});

const affiches = (page: Page) => page.getByRole('listbox', { name: 'Champs affichés' });
const disponibles = (page: Page) => page.getByRole('listbox', { name: 'Champs disponibles' });

test('la fenêtre Colonnes déplace plusieurs champs à la fois, ordre conservé', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('columnheader', { name: 'Statut' })).toBeVisible();

  await page.getByRole('button', { name: 'Colonnes' }).click();
  await affiches(page).getByRole('option', { name: 'Statut', exact: true }).click();
  await affiches(page).getByRole('option', { name: 'Responsable métier' }).click();
  await page.getByRole('button', { name: 'Monter la sélection' }).click();
  await expect(affiches(page).getByRole('option')).toHaveText([
    'Numéro',
    'Statut',
    'Responsable métier',
    'Nom',
    'Criticité',
    'Techno',
    'Utilisateurs',
    'URL de prod',
    'Chef de projet',
  ]);
  await page.getByRole('button', { name: 'Appliquer' }).click();

  const apres = await enTetes(page);
  expect(apres.indexOf('Statut')).toBeLessThan(apres.indexOf('Nom'));
  expect(apres.indexOf('Responsable métier')).toBeLessThan(apres.indexOf('Nom'));

  await page.reload();
  await expect(page.getByRole('columnheader', { name: 'Statut' })).toBeVisible();
  const recharge = await enTetes(page);
  expect(recharge.indexOf('Responsable métier')).toBeLessThan(recharge.indexOf('Nom'));
});

test('la fenêtre Colonnes retire et ajoute des champs, affichage conservé', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('columnheader', { name: 'Techno' })).toBeVisible();

  await page.getByRole('button', { name: 'Colonnes' }).click();
  await affiches(page).getByRole('option', { name: 'Techno' }).click();
  await page.getByRole('button', { name: 'Retirer des champs affichés' }).click();
  await expect(disponibles(page).getByRole('option', { name: 'Techno' })).toBeVisible();
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByRole('columnheader', { name: 'Techno' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('columnheader', { name: 'Nom' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Techno' })).toHaveCount(0);

  // Ré-ajout : le champ arrive en fin de liste.
  await page.getByRole('button', { name: 'Colonnes' }).click();
  await disponibles(page).getByRole('option', { name: 'Techno' }).click();
  await page.getByRole('button', { name: 'Ajouter aux champs affichés' }).click();
  await expect(affiches(page).getByRole('option').last()).toHaveText('Techno');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('columnheader', { name: 'Techno' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Colonnes' }).click();
  await page.getByRole('button', { name: 'Par défaut' }).click();
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByRole('columnheader', { name: 'Techno' })).toBeVisible();
});

test('le menu d’en-tête est en français, sans gestion des colonnes', async ({ page }) => {
  await page.goto('/');
  const entete = page.getByRole('columnheader', { name: 'Nom' });
  await entete.hover();
  await entete.getByRole('button', { name: /menu/i }).click();
  await expect(page.getByRole('menuitem', { name: 'Tri ascendant' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Tri descendant' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /masquer|hide/i })).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: /gérer|manage/i })).toHaveCount(0);
});

test('la couverture se filtre sur les écarts (côté base)', async ({ page }) => {
  await page.goto('/#/coverage');
  await expect(page.getByRole('gridcell', { name: 'Non', exact: true }).first()).toBeVisible();

  await ajouterCritere(page, 'Écart (aucune application)', 'est égal à', 'Oui');
  await expect(page.getByText('Écart (aucune application) est égal à « Oui »')).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'Oui', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'Non', exact: true })).toHaveCount(0);
});

test('dans la couverture, le numéro ouvre la fiche de la capacité', async ({ page }) => {
  await page.goto('/#/coverage');
  const ligne = page.getByRole('row').filter({ hasText: 'Gestion des prospects' });
  await ligne.getByRole('button').first().click();
  await expect(page).toHaveURL(/#\/capabilities\/[^/]+$/);
  await expect(page.getByRole('textbox', { name: 'Nom' })).toHaveValue('Gestion des prospects');
});
