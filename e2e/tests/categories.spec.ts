import { expect, test } from '@playwright/test';
import { CategoriesPage } from '../pages/categories.page';
import { TransactionsPage } from '../pages/transactions.page';

test.describe('Categories Referential Integrity', () => {
  test('blocks deleting an in-use category (409) and allows deletion once transactions are removed', async ({
    page,
  }) => {
    const categoriesPage = new CategoriesPage(page);
    const txPage = new TransactionsPage(page);

    // 1. Create custom Expense category
    await categoriesPage.goto();
    await categoriesPage.createCategory('Subscriptions', 'EXPENSE');
    await expect(page.getByText('Subscriptions')).toBeVisible();

    // 2. Record a transaction under Subscriptions
    await txPage.goto();
    await txPage.addTransaction({
      type: 'EXPENSE',
      category: 'Subscriptions',
      amount: '19.99',
      description: 'Cloud Storage Plan',
    });
    await expect(page.getByText('Cloud Storage Plan')).toBeVisible();

    // 3. Attempting to delete Subscriptions displays backend 409 error
    await categoriesPage.goto();
    await categoriesPage.deleteCategory('Subscriptions');
    await expect(page.getByRole('alert')).toContainText(
      'Cannot delete a category that has existing transactions',
    );
    await expect(page.getByText('Subscriptions')).toBeVisible();

    // 4. Delete the transaction, then delete Subscriptions & verify after reload
    await txPage.goto();
    await txPage.deleteTransaction('Cloud Storage Plan');
    await expect(
      page.locator('table').getByText('Cloud Storage Plan'),
    ).toBeHidden();

    await categoriesPage.goto();
    await categoriesPage.deleteCategory('Subscriptions');
    await expect(page.getByText('Subscriptions')).toBeHidden();

    await page.reload();
    await expect(page.getByText('Subscriptions')).toBeHidden();
  });
});
