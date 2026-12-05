import { expect, test } from '@playwright/test';
import { LoginPage } from '../pages/login.page';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Authentication & Route Guards', () => {
  test('redirects unauthenticated visitors from /dashboard to /login', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('heading', { name: 'Sign in to LedgerFlow' }),
    ).toBeVisible();
  });

  test('shows error banner on invalid credentials', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.gotoLogin();
    await loginPage.login('nobody@ledgerflow.dev', 'WrongPass123!');

    await expect(page.getByRole('alert')).toContainText(
      'Invalid email or password',
    );
  });

  test('registers a new user and lands on dashboard with starter categories', async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    await loginPage.gotoRegister();
    await loginPage.register(
      'Fresh Tester',
      `fresh-${Date.now()}@ledgerflow.dev`,
      'FreshPass123!',
    );

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('link', { name: 'Categories' }).click();
    await expect(page.getByText('Groceries')).toBeVisible();
    await expect(page.getByText('Salary')).toBeVisible();
  });
});
