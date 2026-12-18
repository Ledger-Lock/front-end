import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, firstValueFrom, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AccountDetails,
  AccountRole,
  LoginRequest,
  LoginResponse,
  RegisterCustomerRequest,
  RegisterCustomerResponse,
} from '../models';

interface StoredSession {
  accessToken: string;
  expiresAt: number;
}

const SESSION_STORAGE_KEY = 'ledger_lock_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1`;

  private readonly _accessToken = signal<string | null>(null);
  private readonly _currentUser = signal<AccountDetails | null>(null);
  private readonly _isLoadingProfile = signal(false);
  private hydrationPromise: Promise<void> | null = null;

  readonly accessToken = this._accessToken.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isLoadingProfile = this._isLoadingProfile.asReadonly();

  readonly isAuthenticated = computed(
    () => this._accessToken() !== null && this._currentUser() !== null,
  );

  readonly userRole = computed<AccountRole | null>(() => this._currentUser()?.role ?? null);

  readonly isBlocked = computed(() => {
    const user = this._currentUser();
    if (!user) {
      return false;
    }
    if (user.manuallyBlocked) {
      return true;
    }
    if (!user.velocityBlockedUntil) {
      return false;
    }
    const blockedUntil = Date.parse(user.velocityBlockedUntil);
    return !Number.isNaN(blockedUntil) && blockedUntil > Date.now();
  });

  login(request: LoginRequest): Observable<AccountDetails> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/auth/login`, request).pipe(
      tap((response) => {
        this.persistSession(response);
        this.hydrationPromise = Promise.resolve();
      }),
      switchMap(() => this.refreshProfile()),
    );
  }

  register(request: RegisterCustomerRequest): Observable<RegisterCustomerResponse> {
    return this.http.post<RegisterCustomerResponse>(`${this.baseUrl}/auth/register`, request);
  }

  refreshProfile(): Observable<AccountDetails> {
    this._isLoadingProfile.set(true);
    return this.http.get<AccountDetails>(`${this.baseUrl}/accounts/me`).pipe(
      tap({
        next: (details) => {
          this._currentUser.set(details);
          this._isLoadingProfile.set(false);
        },
        error: () => {
          this._isLoadingProfile.set(false);
        },
      }),
    );
  }

  hydrateSession(): Promise<void> {
    if (this.hydrationPromise) {
      return this.hydrationPromise;
    }

    const session = this.readValidStoredSession();
    if (!session) {
      this.clearSessionState();
      this.hydrationPromise = Promise.resolve();
      return this.hydrationPromise;
    }

    this._accessToken.set(session.accessToken);
    this.hydrationPromise = firstValueFrom(
      this.refreshProfile().pipe(
        map(() => undefined),
        catchError(() => {
          this.clearSessionState();
          return of(undefined);
        }),
      ),
    );
    return this.hydrationPromise;
  }

  ensureHydrated(): Promise<void> {
    return this.hydrationPromise ?? this.hydrateSession();
  }

  logout(redirectToLogin = true): void {
    this.clearSessionState();
    this.hydrationPromise = Promise.resolve();
    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }

  hasRole(...roles: AccountRole[]): boolean {
    const role = this.userRole();
    return role !== null && roles.includes(role);
  }

  private persistSession(response: LoginResponse): void {
    const expiresAt = Date.now() + response.expiresIn * 1000;
    const payload: StoredSession = {
      accessToken: response.accessToken,
      expiresAt,
    };
    this._accessToken.set(response.accessToken);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode errors; in-memory token remains active.
    }
  }

  private readValidStoredSession(): StoredSession | null {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (
        typeof parsed.accessToken !== 'string' ||
        parsed.accessToken.length === 0 ||
        typeof parsed.expiresAt !== 'number' ||
        parsed.expiresAt <= Date.now()
      ) {
        return null;
      }
      return { accessToken: parsed.accessToken, expiresAt: parsed.expiresAt };
    } catch {
      return null;
    }
  }

  private clearSessionState(): void {
    this._accessToken.set(null);
    this._currentUser.set(null);
    this._isLoadingProfile.set(false);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
}
