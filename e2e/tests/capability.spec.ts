import { expect, test } from '@playwright/test';

async function openMenu(page: import('@playwright/test').Page, label: string) {
  await page.goto('/');
  await page.getByText(label, { exact: true }).click();
}

test('la liste des capacités affiche les capacités seedées', async ({ page }) => {
  await openMenu(page, 'Capacités');
  // Le nom d'une capacité racine apparaît aussi en colonne « Parent » de ses enfants.
  await expect(
    page.getByRole('gridcell', { name: 'Gestion de la relation client' }).first(),
  ).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'Gestion des prospects' })).toBeVisible();
});

test("crée une capacité via l'IHM", async ({ page }) => {
  await openMenu(page, 'Capacités');
  await page.getByRole('link', { name: /create/i }).click();
  await page.getByRole('textbox', { name: 'Nom' }).fill('Pilotage de la stratégie');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Pilotage de la stratégie')).toBeVisible();
});

test('la vue Couverture montre les capacités et les écarts', async ({ page }) => {
  await openMenu(page, 'Couverture');
  await expect(page.getByText('Gestion des prospects')).toBeVisible();
  await expect(page.getByText('Facturation')).toBeVisible();
});
