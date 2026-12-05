import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { AuthResponse, UserProfile } from '@ledgerflow/shared';
import { firstValueFrom } from 'rxjs';

const TOKEN_STORAGE_KEY = 'ledgerflow_access_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<UserProfile | null>(null);
  private readonly _isLoading = signal<boolean>(true);
  private initPromise: Promise<void> | null = null;

  readonly user = this._user.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  getToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  initSession(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      const token = this.getToken();
      if (!token) {
        this._isLoading.set(false);
        return;
      }

      try {
        const profile = await firstValueFrom(
          this.http.get<UserProfile>('/api/auth/me'),
        );
        this._user.set(profile);
      } catch {
        this.clearSession();
      } finally {
        this._isLoading.set(false);
      }
    })();

    return this.initPromise;
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>('/api/auth/login', { email, password }),
    );
    this.setSession(res);
  }

  async register(name: string, email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>('/api/auth/register', {
        name,
        email,
        password,
      }),
    );
    this.setSession(res);
  }

  logout(redirect = true): void {
    this.clearSession();
    if (redirect) {
      void this.router.navigateByUrl('/login');
    }
  }

  private setSession(res: AuthResponse): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
    this._user.set(res.user);
    this._isLoading.set(false);
    this.initPromise = Promise.resolve();
  }

  private clearSession(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    this._user.set(null);
  }
}
