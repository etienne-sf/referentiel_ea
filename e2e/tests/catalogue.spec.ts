import { expect, test } from '@playwright/test';

test('la liste affiche les applications seedées', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Outil de paie')).toBeVisible();
  await expect(page.getByText('Portail RH')).toBeVisible();
  // Pagination côté serveur : le total est affiché dans le pied de grille.
  await expect(page.getByText(/of \d+/i)).toBeVisible();
});

test('trier par colonne via l’en-tête (côté serveur)', async ({ page }) => {
  await page.goto('/');
  const entete = page.getByRole('columnheader', { name: 'Nom' });
  await entete.click();
  await expect(entete).toHaveAttribute('aria-sort', 'ascending');
});

test('éditer une cellule en ligne et persister', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('gridcell', { name: 'Portail RH' }).dblclick();
  const champ = page.getByRole('textbox');
  await champ.fill('Portail RH édité');
  await page.keyboard.press('Enter');

  await expect(page.getByText('Portail RH édité')).toBeVisible();
  // Persistance : recharger et revérifier.
  await page.reload();
  await expect(page.getByText('Portail RH édité')).toBeVisible();
});

test('créer une application (avec accents) puis la retrouver dans la liste', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /create/i }).click();

  await page.getByRole('textbox', { name: 'Nom' }).fill('Café résumé E2E');
  await page.getByRole('textbox', { name: 'Responsable métier' }).fill('Testeur E2E');
  // Le statut a une valeur par défaut (« En service »).
  await page.getByRole('button', { name: /^save/i }).click();

  await expect(page.getByText('Café résumé E2E')).toBeVisible();
});

test('le lien « Numéro » ouvre la fiche et affiche le titre « Application {nom} »', async ({
  page,
}) => {
  await page.goto('/');
  const ligne = page.getByRole('row').filter({ hasText: 'Outil de paie' });
  await ligne.getByRole('button').first().click(); // le numéro est un lien vers la fiche
  await expect(page.getByText('Application Outil de paie')).toBeVisible();
});

test('aucun bouton de suppression sur la fiche (ADR 0010)', async ({ page }) => {
  await page.goto('/');
  const ligne = page.getByRole('row').filter({ hasText: 'Outil de paie' });
  await ligne.getByRole('button').first().click();

  await expect(page.getByRole('button', { name: /^save$|enregistrer/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^delete$|supprimer/i })).toHaveCount(0);
});
