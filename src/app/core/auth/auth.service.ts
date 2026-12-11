import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, tap, timeout } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { apiUrl } from '../config/api.config';
import { Credentials, User } from './user.model';

/** The app must still start when the API does not answer. */
export const HYDRATION_TIMEOUT_MS = 5000;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly userState = signal<User | null>(null);
  private readonly loadingState = signal(false);

  readonly user = this.userState.asReadonly();
  readonly isAuthenticated = computed(() => this.userState() !== null);
  readonly isAdmin = computed(() => this.userState()?.role === 'admin');
  readonly isLoading = this.loadingState.asReadonly();

  login(credentials: Credentials): Observable<User> {
    return this.track(
      this.http.post<ApiResource<User>>(apiUrl('/auth/login'), credentials).pipe(
        map((response) => response.data),
        tap((user) => {
          this.userState.set(user);
        }),
      ),
    );
  }

  /** Always ends the local session, even if the request fails. */
  logout(): Observable<void> {
    return this.track(
      this.http.post<undefined>(apiUrl('/auth/logout'), null).pipe(
        catchError(() => of(undefined)),
        tap(() => {
          this.clearSession();
        }),
      ),
    );
  }

  /** Restores the session held by the BFF cookie, if there is one. */
  hydrate(): Observable<void> {
    return this.track(
      this.http.get<ApiResource<User>>(apiUrl('/auth/me')).pipe(
        timeout(HYDRATION_TIMEOUT_MS),
        map((response) => response.data),
        catchError(() => of(null)),
        map((user) => {
          this.userState.set(user);
        }),
      ),
    );
  }

  clearSession(): void {
    this.userState.set(null);
  }

  private track<T>(request: Observable<T>): Observable<T> {
    this.loadingState.set(true);

    return request.pipe(
      finalize(() => {
        this.loadingState.set(false);
      }),
    );
  }
}
