import { type Page } from '@playwright/test';

export class TransactionsPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/transactions');
  }

  async addTransaction(input: {
    type?: 'EXPENSE' | 'INCOME';
    category: string;
    amount: string;
    description: string;
    date?: string;
    notes?: string;
  }): Promise<void> {
    await this.page.getByRole('button', { name: '+ Add transaction' }).click();
    const dialog = this.page.getByRole('dialog');

    if (input.type === 'INCOME') {
      await dialog.getByLabel('Income').check();
    } else {
      await dialog.getByLabel('Expense').check();
    }

    await dialog.getByLabel('Category').selectOption({ label: input.category });
    await dialog.getByLabel('Amount ($)').fill(input.amount);
    if (input.date) {
      await dialog.getByLabel('Date').fill(input.date);
    }
    await dialog.getByLabel('Description').fill(input.description);
    if (input.notes) {
      await dialog.getByLabel('Notes (optional)').fill(input.notes);
    }
    await dialog.getByRole('button', { name: 'Save transaction' }).click();
  }

  async editTransactionAmount(
    description: string,
    newAmount: string,
  ): Promise<void> {
    await this.page
      .getByRole('button', { name: `Edit ${description}` })
      .click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Amount ($)').fill(newAmount);
    await dialog.getByRole('button', { name: 'Save transaction' }).click();
  }

  async deleteTransaction(description: string): Promise<void> {
    await this.page
      .getByRole('button', { name: `Delete ${description}` })
      .click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Delete transaction' }).click();
  }

  async search(term: string): Promise<void> {
    await this.page.getByLabel('Search').fill(term);
    await this.page.getByRole('button', { name: 'Apply' }).click();
  }
}
