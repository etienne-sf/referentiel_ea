import { expect, test } from '@playwright/test';

async function openMenu(page: import('@playwright/test').Page, label: string) {
  await page.goto('/');
  await page.getByText(label, { exact: true }).click();
}

test('la liste des capacités affiche les capacités seedées', async ({ page }) => {
  await openMenu(page, 'Capacités');
  await expect(page.getByText('Relation client')).toBeVisible();
  await expect(page.getByText('Gérer les prospects')).toBeVisible();
});

test("crée une capacité via l'IHM", async ({ page }) => {
  await openMenu(page, 'Capacités');
  await page.getByRole('link', { name: /create/i }).click();
  await page.getByRole('textbox', { name: 'Nom' }).fill('Piloter la stratégie');
  await page.getByRole('button', { name: /^save/i }).click();
  await expect(page.getByText('Piloter la stratégie')).toBeVisible();
});

test('la vue Couverture montre les capacités et les écarts', async ({ page }) => {
  await openMenu(page, 'Couverture');
  await expect(page.getByText('Gérer les prospects')).toBeVisible();
  await expect(page.getByText('Facturer')).toBeVisible();
});
