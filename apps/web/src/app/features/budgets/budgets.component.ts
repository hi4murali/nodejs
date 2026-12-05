import { Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  type BudgetHealthStatus,
  type BudgetStatusDto,
  type CategoryDto,
  formatCents,
} from '@ledgerflow/shared';
import { ApiService } from '../../core/services/api.service';
import { MonthStateService } from '../../core/services/month-state.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-budgets',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Monthly Budgets</h1>
        <p class="page-subtitle">
          Spending limits for {{ monthState.selectedMonth() }}
        </p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    <div class="budgets-layout">
      <section class="card" aria-labelledby="budget-form-heading">
        <h2 id="budget-form-heading" class="card-title">
          Set or Update Budget
        </h2>

        <form [formGroup]="form" (ngSubmit)="saveBudget()" novalidate>
          <div class="form-field">
            <label for="budget-category">Expense category</label>
            <select
              id="budget-category"
              class="form-control"
              formControlName="categoryId"
            >
              @for (cat of expenseCategories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>

          <div class="form-field">
            <label for="budget-limit">Monthly limit ($)</label>
            <input
              id="budget-limit"
              type="number"
              step="0.01"
              min="0.01"
              inputmode="decimal"
              class="form-control"
              formControlName="limitDollars"
              [attr.aria-invalid]="submitted() && form.controls.limitDollars.invalid ? 'true' : null"
            />
            @if (submitted() && form.controls.limitDollars.invalid) {
              <span class="field-error">Enter a limit greater than 0.</span>
            }
          </div>

          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save budget' }}
          </button>
        </form>
      </section>

      <section aria-labelledby="budget-list-heading">
        <h2 id="budget-list-heading" class="visually-hidden">
          Configured budgets for {{ monthState.selectedMonth() }}
        </h2>

        @if (loading()) {
          <div class="card empty-state" role="status">Loading budgets...</div>
        } @else if (budgets().length === 0) {
          <div class="card empty-state">
            No budgets configured for {{ monthState.selectedMonth() }} yet.
          </div>
        } @else {
          <div class="budget-cards">
            @for (budget of budgets(); track budget.id) {
              <article class="card budget-card">
                <div class="budget-card-top">
                  <div class="cat-label">
                    <span
                      class="color-dot"
                      [style.background]="budget.categoryColor"
                    ></span>
                    <h3>{{ budget.categoryName }}</h3>
                  </div>
                  <span class="badge" [class]="statusClass(budget.status)">
                    {{ statusLabel(budget.status) }}
                  </span>
                </div>

                <div class="budget-numbers num-tabular">
                  <span>
                    <strong>{{ formatMoney(budget.spentCents) }}</strong> spent
                    of {{ formatMoney(budget.limitCents) }}
                  </span>
                  <span>
                    @if (budget.remainingCents >= 0) {
                      {{ formatMoney(budget.remainingCents) }} left
                    } @else {
                      Over by {{ formatMoney(-budget.remainingCents) }}
                    }
                  </span>
                </div>

                <div class="progress-track">
                  <div
                    class="progress-fill"
                    [class]="'status-' + budget.status"
                    [style.width.%]="clampPercent(budget.percentUsed)"
                  ></div>
                </div>

                <div class="budget-card-actions">
                  <span class="field-hint num-tabular">
                    {{ budget.percentUsed }}% used
                  </span>
                  <div class="action-buttons">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      [attr.aria-label]="'Edit budget for ' + budget.categoryName"
                      (click)="editBudget(budget)"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      class="btn btn-danger btn-sm"
                      [attr.aria-label]="'Remove budget for ' + budget.categoryName"
                      (click)="removeBudget(budget)"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            }
          </div>
        }
      </section>
    </div>
  `,
  styleUrl: './budgets.component.css',
})
export class BudgetsComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  readonly monthState = inject(MonthStateService);

  readonly expenseCategories = signal<CategoryDto[]>([]);
  readonly budgets = signal<BudgetStatusDto[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly submitted = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    categoryId: ['', [Validators.required]],
    limitDollars: [null as number | null, [Validators.required, Validators.min(0.01)]],
  });

  constructor() {
    this.loadExpenseCategories();
    effect(() => {
      const month = this.monthState.selectedMonth();
      this.loadBudgets(month);
    });
  }

  formatMoney(cents: number): string {
    return formatCents(cents);
  }

  clampPercent(percent: number): number {
    return Math.min(100, Math.max(0, percent));
  }

  statusClass(status: BudgetHealthStatus): string {
    if (status === 'OVER_BUDGET') return 'badge-over-budget';
    if (status === 'WARNING') return 'badge-warning';
    return 'badge-on-track';
  }

  statusLabel(status: BudgetHealthStatus): string {
    if (status === 'OVER_BUDGET') return 'Over budget';
    if (status === 'WARNING') return 'Warning';
    return 'On track';
  }

  editBudget(budget: BudgetStatusDto): void {
    this.form.patchValue({
      categoryId: budget.categoryId,
      limitDollars: Number((budget.limitCents / 100).toFixed(2)),
    });
  }

  saveBudget(): void {
    this.submitted.set(true);
    this.error.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const limitCents = Math.round(Number(raw.limitDollars) * 100);
    if (!Number.isFinite(limitCents) || limitCents < 1) {
      this.error.set('Monthly limit must be at least $0.01.');
      return;
    }

    this.saving.set(true);
    this.api
      .upsertBudget({
        categoryId: raw.categoryId,
        month: this.monthState.selectedMonth(),
        limitCents,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.submitted.set(false);
          this.form.patchValue({ limitDollars: null });
          this.loadBudgets(this.monthState.selectedMonth());
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(extractApiErrorMessage(err, 'Failed to save budget.'));
        },
      });
  }

  removeBudget(budget: BudgetStatusDto): void {
    this.error.set('');
    this.api.deleteBudget(budget.id).subscribe({
      next: () => this.loadBudgets(this.monthState.selectedMonth()),
      error: (err) =>
        this.error.set(extractApiErrorMessage(err, 'Failed to remove budget.')),
    });
  }

  private loadExpenseCategories(): void {
    this.api.getCategories('EXPENSE').subscribe({
      next: (cats) => {
        this.expenseCategories.set(cats);
        if (cats.length > 0 && !this.form.controls.categoryId.value) {
          this.form.controls.categoryId.setValue(cats[0].id);
        }
      },
      error: (err) =>
        this.error.set(extractApiErrorMessage(err, 'Failed to load categories.')),
    });
  }

  private loadBudgets(month: string): void {
    this.loading.set(true);
    this.api.getBudgets(month).subscribe({
      next: (items) => {
        this.budgets.set(items);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiErrorMessage(err, 'Failed to load budgets.'));
        this.loading.set(false);
      },
    });
  }
}
