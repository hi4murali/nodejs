import fs from 'node:fs';
import path from 'node:path';
import { expect, test as setup } from '@playwright/test';
import { resetTestDatabase } from '../fixtures/db-reset';
import { LoginPage } from '../pages/login.page';

const authFile = path.join(__dirname, '..', '.auth', 'user.json');

setup('reset test DB and create authenticated storageState', async ({ page }) => {
  await resetTestDatabase();
  fs.mkdirSync(path.dirname(authFile), { recursive: true });

  const loginPage = new LoginPage(page);
  await loginPage.gotoRegister();
  await loginPage.register('E2E Primary User', 'e2e@ledgerflow.dev', 'TestPass123!');

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('heading', { name: 'Monthly Overview' }),
  ).toBeVisible();

  await page.context().storageState({ path: authFile });
});
