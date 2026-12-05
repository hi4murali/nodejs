import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type BudgetHealthStatus,
  type DashboardSummaryDto,
  formatCents,
} from '@ledgerflow/shared';
import { ApiService } from '../../core/services/api.service';
import { MonthStateService } from '../../core/services/month-state.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Monthly Overview</h1>
        <p class="page-subtitle">Summary for {{ monthState.selectedMonth() }}</p>
      </div>
      <a routerLink="/transactions" class="btn btn-primary">+ Add transaction</a>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    @if (loading()) {
      <div class="card empty-state" role="status">Loading dashboard...</div>
    } @else {
      @if (summary(); as data) {
      <section class="grid-kpis" aria-label="Monthly key metrics">
        <article class="card kpi-card">
          <div class="kpi-label">Total Income</div>
          <div class="kpi-value amount-income" data-testid="kpi-income">
            {{ formatMoney(data.totalIncomeCents) }}
          </div>
        </article>

        <article class="card kpi-card">
          <div class="kpi-label">Total Expenses</div>
          <div class="kpi-value amount-expense" data-testid="kpi-expense">
            {{ formatMoney(data.totalExpenseCents) }}
          </div>
        </article>

        <article class="card kpi-card">
          <div class="kpi-label">Net Balance</div>
          <div
            class="kpi-value num-tabular"
            [class.amount-income]="data.netBalanceCents >= 0"
            [class.amount-expense]="data.netBalanceCents < 0"
            data-testid="kpi-net"
          >
            {{ formatMoney(data.netBalanceCents) }}
          </div>
        </article>

        <article class="card kpi-card">
          <div class="kpi-label">Savings Rate</div>
          <div class="kpi-value num-tabular" data-testid="kpi-savings">
            {{ data.savingsRatePercent }}%
          </div>
        </article>
      </section>

      <div class="grid-two">
        <section class="card" aria-labelledby="budget-progress-heading">
          <div class="section-head">
            <h2 id="budget-progress-heading" class="card-title">
              Budget Progress
            </h2>
            <a routerLink="/budgets" class="text-link">Manage budgets</a>
          </div>

          @if (data.budgets.length === 0) {
            <p class="empty-state">
              No budgets set for this month yet.
            </p>
          } @else {
            <ul class="budget-list">
              @for (budget of data.budgets; track budget.id) {
                <li class="budget-item">
                  <div class="budget-row">
                    <span class="cat-label">
                      <span
                        class="color-dot"
                        [style.background]="budget.categoryColor"
                      ></span>
                      <strong>{{ budget.categoryName }}</strong>
                    </span>
                    <span class="badge" [class]="statusClass(budget.status)">
                      {{ statusLabel(budget.status) }}
                    </span>
                  </div>
                  <div class="budget-meta num-tabular">
                    <span>
                      {{ formatMoney(budget.spentCents) }} of
                      {{ formatMoney(budget.limitCents) }}
                    </span>
                    <span>{{ budget.percentUsed }}%</span>
                  </div>
                  <div class="progress-track">
                    <div
                      class="progress-fill"
                      [class]="'status-' + budget.status"
                      [style.width.%]="clampPercent(budget.percentUsed)"
                    ></div>
                  </div>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card" aria-labelledby="spending-breakdown-heading">
          <h2 id="spending-breakdown-heading" class="card-title">
            Spending by Category
          </h2>
          @if (data.spendingByCategory.length === 0) {
            <p class="empty-state">No expenses recorded for this month.</p>
          } @else {
            <ul class="spend-list">
              @for (item of data.spendingByCategory; track item.categoryId) {
                <li class="spend-item">
                  <div class="spend-row">
                    <span class="cat-label">
                      <span
                        class="color-dot"
                        [style.background]="item.categoryColor"
                      ></span>
                      {{ item.categoryName }}
                    </span>
                    <span class="num-tabular">
                      <strong>{{ formatMoney(item.totalCents) }}</strong>
                      ({{ item.percentOfExpenses }}%)
                    </span>
                  </div>
                </li>
              }
            </ul>
          }
        </section>
      </div>

      <section
        class="card recent-section"
        aria-labelledby="recent-tx-heading"
      >
        <div class="section-head">
          <h2 id="recent-tx-heading" class="card-title">Recent Transactions</h2>
          <a routerLink="/transactions" class="text-link">View all</a>
        </div>

        @if (data.recentTransactions.length === 0) {
          <p class="empty-state">No transactions in {{ data.month }} yet.</p>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-labelledby="recent-tx-heading"
            class="table-wrapper"
          >
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th class="align-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                @for (tx of data.recentTransactions; track tx.id) {
                  <tr>
                    <td class="num-tabular">{{ tx.occurredOn }}</td>
                    <th scope="row">{{ tx.description }}</th>
                    <td>
                      <span class="cat-label">
                        <span
                          class="color-dot"
                          [style.background]="tx.category.color"
                        ></span>
                        {{ tx.category.name }}
                      </span>
                    </td>
                    <td class="align-right">
                      <span
                        [class.amount-income]="tx.type === 'INCOME'"
                        [class.amount-expense]="tx.type === 'EXPENSE'"
                      >
                        {{ tx.type === 'INCOME' ? '+' : '-' }}{{ formatMoney(tx.amountCents) }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
      }
    }
  `,
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  private readonly api = inject(ApiService);
  readonly monthState = inject(MonthStateService);

  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    effect(() => {
      const month = this.monthState.selectedMonth();
      this.loadSummary(month);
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

  private loadSummary(month: string): void {
    this.loading.set(true);
    this.error.set('');

    this.api.getDashboardSummary(month).subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          extractApiErrorMessage(err, 'Failed to load monthly summary.'),
        );
        this.loading.set(false);
      },
    });
  }
}
