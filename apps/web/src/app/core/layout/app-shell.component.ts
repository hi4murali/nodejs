import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { MonthStateService } from '../services/month-state.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell-layout">
      <aside class="sidebar" aria-label="Primary navigation">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">LF</span>
          <div>
            <div class="brand-name">LedgerFlow</div>
            <div class="brand-tag">Expense &amp; Budget</div>
          </div>
        </div>

        <nav class="nav-list">
          <a routerLink="/dashboard" routerLinkActive="active" class="nav-link">
            Dashboard
          </a>
          <a routerLink="/transactions" routerLinkActive="active" class="nav-link">
            Transactions
          </a>
          <a routerLink="/budgets" routerLinkActive="active" class="nav-link">
            Budgets
          </a>
          <a routerLink="/categories" routerLinkActive="active" class="nav-link">
            Categories
          </a>
        </nav>

        <div class="sidebar-footer">
          @if (auth.user(); as currentUser) {
            <div class="user-summary">
              <div class="user-name">{{ currentUser.name }}</div>
              <div class="user-email">{{ currentUser.email }}</div>
            </div>
          }
          <button
            type="button"
            class="btn btn-secondary btn-sm logout-btn"
            (click)="auth.logout()"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <div class="month-picker">
            <label for="global-month-select">Active month</label>
            <input
              id="global-month-select"
              type="month"
              class="form-control month-input"
              aria-label="Active month"
              [value]="monthState.selectedMonth()"
              (change)="onMonthChange($event)"
            />
          </div>
        </header>

        <main class="page-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styleUrl: './app-shell.component.css',
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  readonly monthState = inject(MonthStateService);

  onMonthChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value) {
      this.monthState.setMonth(input.value);
    }
  }
}
