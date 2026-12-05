import { expect, test } from '@playwright/test';
import { BudgetsPage } from '../pages/budgets.page';
import { DashboardPage } from '../pages/dashboard.page';
import { TransactionsPage } from '../pages/transactions.page';

test.describe('Budgets & Transactions Persistence', () => {
  test('tracks spending progress, over-budget state, filtering, editing, and deletion', async ({
    page,
  }) => {
    const budgetsPage = new BudgetsPage(page);
    const txPage = new TransactionsPage(page);
    const dashboardPage = new DashboardPage(page);

    // 1. Set Groceries monthly budget to $200.00
    await budgetsPage.goto();
    await budgetsPage.setBudget('Groceries', '200');
    const groceriesBudgetCard = budgetsPage.budgetCard('Groceries');
    await expect(groceriesBudgetCard).toContainText('$0.00 spent of $200.00');
    await expect(groceriesBudgetCard).toContainText('On track');

    // 2. Add $150.00 Groceries expense & assert Dashboard + reload persistence
    await txPage.goto();
    await txPage.addTransaction({
      type: 'EXPENSE',
      category: 'Groceries',
      amount: '150',
      description: 'Whole Foods Haul',
    });
    await expect(page.getByText('Whole Foods Haul')).toBeVisible();

    await dashboardPage.goto();
    await expect(dashboardPage.totalExpenses).toHaveText('$150.00');
    const dashBudget = dashboardPage.budgetItem('Groceries');
    await expect(dashBudget).toContainText('75%');
    await expect(dashBudget).toContainText('On track');

    await page.reload();
    await expect(dashboardPage.totalExpenses).toHaveText('$150.00');
    await expect(dashboardPage.budgetItem('Groceries')).toContainText('75%');

    // 3. Add $80.00 Groceries expense -> pushes total to $230.00 / $200.00 (Over budget)
    await txPage.goto();
    await txPage.addTransaction({
      type: 'EXPENSE',
      category: 'Groceries',
      amount: '80',
      description: 'Weekend Market',
    });

    await budgetsPage.goto();
    await expect(groceriesBudgetCard).toContainText('$230.00 spent of $200.00');
    await expect(groceriesBudgetCard).toContainText('Over budget');
    await expect(groceriesBudgetCard).toContainText('Over by $30.00');

    // 4. Filter, edit, and delete a transaction -> totals recalculate
    await txPage.goto();
    await txPage.search('Weekend');
    await expect(page.getByText('Weekend Market')).toBeVisible();
    await expect(page.getByText('Whole Foods Haul')).toBeHidden();

    await txPage.editTransactionAmount('Weekend Market', '40');
    await expect(page.getByText('-$40.00')).toBeVisible();

    await txPage.deleteTransaction('Weekend Market');
    await expect(page.locator('table').getByText('Weekend Market')).toBeHidden();

    await dashboardPage.goto();
    await expect(dashboardPage.totalExpenses).toHaveText('$150.00');
  });
});
