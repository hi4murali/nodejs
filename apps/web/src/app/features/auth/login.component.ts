import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="auth-card card">
        <div class="auth-brand">
          <span class="brand-badge" aria-hidden="true">LF</span>
          <h1>Sign in to LedgerFlow</h1>
          <p class="page-subtitle">
            Track expenses, monthly budgets, and cashflow in one place.
          </p>
        </div>

        @if (serverError()) {
          <div class="alert alert-error" role="alert">
            {{ serverError() }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="form-field">
            <label for="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              name="email"
              class="form-control"
              autocomplete="email"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              formControlName="email"
              [attr.aria-invalid]="showError('email') ? 'true' : null"
              [attr.aria-describedby]="showError('email') ? 'login-email-err' : null"
              required
            />
            @if (showError('email')) {
              <span id="login-email-err" class="field-error">
                Please enter a valid email address.
              </span>
            }
          </div>

          <div class="form-field">
            <label for="login-password">Password</label>
            <div class="password-row">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                name="password"
                class="form-control"
                autocomplete="current-password"
                formControlName="password"
                [attr.aria-invalid]="showError('password') ? 'true' : null"
                [attr.aria-describedby]="showError('password') ? 'login-pass-err' : null"
                required
              />
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [attr.aria-pressed]="showPassword()"
                (click)="showPassword.set(!showPassword())"
              >
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
            @if (showError('password')) {
              <span id="login-pass-err" class="field-error">
                Password is required.
              </span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary submit-btn"
            [disabled]="submitting()"
          >
            {{ submitting() ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>

        <div class="demo-box alert alert-info">
          <div>
            <strong>Demo account:</strong> <code>demo&#64;ledgerflow.dev</code> /
            <code>DemoPass123!</code>
          </div>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            (click)="fillDemo()"
          >
            Use demo credentials
          </button>
        </div>

        <p class="auth-switch">
          New to LedgerFlow?
          <a routerLink="/register">Create an account</a>
        </p>
      </div>
    </div>
  `,
  styleUrl: './auth.component.css',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly showPassword = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  showError(field: 'email' | 'password'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  fillDemo(): void {
    this.form.setValue({
      email: 'demo@ledgerflow.dev',
      password: 'DemoPass123!',
    });
    this.serverError.set('');
  }

  async onSubmit(): Promise<void> {
    this.submitted.set(true);
    this.serverError.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.login(email, password);
      await this.router.navigateByUrl('/dashboard');
    } catch (err) {
      this.serverError.set(
        extractApiErrorMessage(err, 'Invalid email or password.'),
      );
    } finally {
      this.submitting.set(false);
    }
  }
}
