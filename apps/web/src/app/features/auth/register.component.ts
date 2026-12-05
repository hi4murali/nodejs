import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="auth-card card">
        <div class="auth-brand">
          <span class="brand-badge" aria-hidden="true">LF</span>
          <h1>Create your account</h1>
          <p class="page-subtitle">
            Start with pre-configured categories and monthly budget tracking.
          </p>
        </div>

        @if (serverError()) {
          <div class="alert alert-error" role="alert">
            {{ serverError() }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="form-field">
            <label for="register-name">Full name</label>
            <input
              id="register-name"
              type="text"
              name="name"
              class="form-control"
              autocomplete="name"
              formControlName="name"
              [attr.aria-invalid]="showError('name') ? 'true' : null"
              [attr.aria-describedby]="showError('name') ? 'reg-name-err' : null"
              required
            />
            @if (showError('name')) {
              <span id="reg-name-err" class="field-error">
                Name must be at least 2 characters.
              </span>
            }
          </div>

          <div class="form-field">
            <label for="register-email">Email</label>
            <input
              id="register-email"
              type="email"
              name="email"
              class="form-control"
              autocomplete="email"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              formControlName="email"
              [attr.aria-invalid]="showError('email') ? 'true' : null"
              [attr.aria-describedby]="showError('email') ? 'reg-email-err' : null"
              required
            />
            @if (showError('email')) {
              <span id="reg-email-err" class="field-error">
                Please enter a valid email address.
              </span>
            }
          </div>

          <div class="form-field">
            <label for="register-password">Password</label>
            <div class="password-row">
              <input
                id="register-password"
                [type]="showPassword() ? 'text' : 'password'"
                name="password"
                class="form-control"
                autocomplete="new-password"
                formControlName="password"
                aria-describedby="reg-password-hint"
                [attr.aria-invalid]="showError('password') ? 'true' : null"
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
            <span id="reg-password-hint" class="field-hint">
              Minimum 8 characters.
            </span>
            @if (showError('password')) {
              <span class="field-error">
                Password must be at least 8 characters.
              </span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary submit-btn"
            [disabled]="submitting()"
          >
            {{ submitting() ? 'Creating account...' : 'Create account' }}
          </button>
        </form>

        <p class="auth-switch">
          Already have an account?
          <a routerLink="/login">Sign in</a>
        </p>
      </div>
    </div>
  `,
  styleUrl: './auth.component.css',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly showPassword = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  showError(field: 'name' | 'email' | 'password'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.touched || this.submitted());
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
      const { name, email, password } = this.form.getRawValue();
      await this.auth.register(name, email, password);
      await this.router.navigateByUrl('/dashboard');
    } catch (err) {
      this.serverError.set(
        extractApiErrorMessage(err, 'Could not create account.'),
      );
    } finally {
      this.submitting.set(false);
    }
  }
}
