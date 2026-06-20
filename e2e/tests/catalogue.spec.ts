import { expect, test } from '@playwright/test';

const API = 'http://localhost:4010/graphql';

test('la liste affiche les applications seedées', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Outil de paie')).toBeVisible();
  await expect(page.getByText('Portail RH')).toBeVisible();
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

test('éditer une application affiche le titre « Application {nom} »', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Outil de paie').click();
  await expect(page.getByText('Application Outil de paie')).toBeVisible();
});

test('le clavier valide la sélection des listes déroulantes (Tab)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /create/i }).click();

  const criticite = page.getByRole('combobox', { name: /criticité/i });
  await criticite.click(); // ouvre la liste
  await criticite.press('ArrowDown'); // surligne une option
  await criticite.press('Tab'); // autoSelect : valide l'option surlignée au blur

  await expect(criticite).not.toHaveValue('');
});

test("aucun bouton de suppression sur l'édition (ADR 0010)", async ({ page }) => {
  await page.goto('/');
  await page.getByText('Outil de paie').click(); // ouvre l'édition

  await expect(page.getByRole('button', { name: /^save$|enregistrer/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^delete$|supprimer/i })).toHaveCount(0);
});

test('la pagination limite le nombre de lignes affichées', async ({ page, request }) => {
  // Garantit > 5 applications pour déclencher la pagination.
  for (let i = 1; i <= 5; i++) {
    await request.post(API, {
      data: {
        query: 'mutation($i: ApplicationInput!) { creerApplication(input: $i) { id } }',
        variables: { i: { nom: `Pagination ${i}`, responsableMetier: 'X', statut: 'En service' } },
      },
    });
  }

  await page.goto('/');
  await page.getByLabel(/rows per page/i).click();
  await page.getByRole('option', { name: '5', exact: true }).click();

  // 5 lignes de données + 1 ligne d'en-tête (le bug affichait toutes les lignes).
  await expect(page.getByRole('row')).toHaveCount(6);
  await expect(page.getByText(/1\s*[–-]\s*5\s+of\s+\d+/i)).toBeVisible();
});
