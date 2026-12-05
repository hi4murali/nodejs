import { type Page } from '@playwright/test';

export class CategoriesPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/categories');
  }

  async createCategory(
    name: string,
    type: 'EXPENSE' | 'INCOME' = 'EXPENSE',
  ): Promise<void> {
    await this.page.getByLabel('Category name').fill(name);
    if (type === 'INCOME') {
      await this.page.getByRole('radio', { name: 'Income' }).check();
    } else {
      await this.page.getByRole('radio', { name: 'Expense' }).check();
    }
    await this.page.getByRole('button', { name: 'Add category' }).click();
  }

  async deleteCategory(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Delete ${name}` }).click();
  }
}
