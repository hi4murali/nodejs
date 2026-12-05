import { type Page } from '@playwright/test';

export class DashboardPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/dashboard');
  }

  get heading() {
    return this.page.getByRole('heading', { name: 'Monthly Overview' });
  }

  get totalIncome() {
    return this.page.getByTestId('kpi-income');
  }

  get totalExpenses() {
    return this.page.getByTestId('kpi-expense');
  }

  get netBalance() {
    return this.page.getByTestId('kpi-net');
  }

  budgetItem(categoryName: string) {
    return this.page
      .locator('.budget-item')
      .filter({ hasText: categoryName });
  }
}
