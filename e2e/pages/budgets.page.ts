import { type Page } from '@playwright/test';

export class BudgetsPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/budgets');
  }

  async setBudget(categoryName: string, limitDollars: string): Promise<void> {
    await this.page
      .getByLabel('Expense category')
      .selectOption({ label: categoryName });
    await this.page.getByLabel('Monthly limit ($)').fill(limitDollars);
    await this.page.getByRole('button', { name: 'Save budget' }).click();
  }

  budgetCard(categoryName: string) {
    return this.page
      .locator('.budget-card')
      .filter({ hasText: categoryName });
  }
}
