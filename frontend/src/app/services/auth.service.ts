import { environment } from '../../environments/environment';
import { Injectable, InjectionToken, Optional, Inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, firstValueFrom, tap } from 'rxjs';
import { mergePrefs } from '../profile/notification-prefs';
import { createSerializer } from '../theme/theme-prefs';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

export interface User {
  id: string;
  userName: string;
  email: string;
  role: string;
  profilePictureUrl?: string;
  phoneNumber?: string;
  preferences?: string; // JSON string
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface UpdateProfileRequest {
  userName: string;
  profilePictureUrl?: string;
  phoneNumber?: string;
  /** Leave out to keep the stored preferences; the server replaces the whole blob when it is sent. */
  preferences?: string;
}

export interface InitiateActivationRequest {
  username: string;
  email: string;
}

export interface CompleteActivationRequest {
  username: string;
  email: string;
  code: string;
  newPassword: string;
}

/**
 * Backend bazen token/role gibi ekstra alanlar döndürebilir.
 * Bu yüzden response'u esnek tutuyoruz.
 */
export type AuthResponse = {
  status?: string; // SUCCESS or FIRST_LOGIN_REQUIRED
  token?: string;
  id?: string;
  userName?: string;
  email?: string;
  role?: string;
  accessToken?: string;
  preferences?: string;
  // Potential PascalCase versions
  Id?: string;
  UserName?: string;
  Email?: string;
  Role?: string;
  ProfilePictureUrl?: string;
  PhoneNumber?: string;
  Preferences?: string;
  user?: any; // Nested user object
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authRoot: string;

  private readonly STORAGE_USER = 'currentUser';
  private readonly STORAGE_TOKEN = 'token';

  private currentUserSubject = new BehaviorSubject<User | null>(this.readUserFromStorage());
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router,
    @Optional() @Inject(API_BASE_URL) baseUrl?: string
  ) {
    const normalizedBase = (baseUrl ?? environment.apiUrl.replace(/\/api$/, '')).replace(/\/+$/, '');
    this.authRoot = `${normalizedBase}/api/auth`;
    this.keepSignedIn();
  }

  private lastRefresh = 0;

  /** Swaps the token for a fresh one now, every 30 minutes, and when the tab comes back, so using the app never signs you out. */
  private keepSignedIn(): void {
    const refresh = () => {
      if (!this.token || Date.now() - this.lastRefresh < 10 * 60_000) return;
      this.lastRefresh = Date.now();
      this.http.post<{ token?: string }>(`${this.authRoot}/refresh`, {}).subscribe({
        next: r => { if (r.token) localStorage.setItem(this.STORAGE_TOKEN, r.token); },
        error: () => { this.lastRefresh = 0; },
      });
    };
    refresh();
    setInterval(refresh, 30 * 60_000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authRoot}/login`, request).pipe(
      tap(res => {
        if (res.status === 'SUCCESS' || !res.status) {
          this.persistAuth(res);
        }
      })
    );
  }

  initiateActivation(request: InitiateActivationRequest): Observable<any> {
    return this.http.post<any>(`${this.authRoot}/initiate-activation`, request);
  }

  completeActivation(request: CompleteActivationRequest): Observable<any> {
    return this.http.post<any>(`${this.authRoot}/complete-activation`, request);
  }

  // New Profile Methods
  updateProfile(request: UpdateProfileRequest): Observable<any> {
    // We assume backend has a ProfileController at /api/profile
    const url = this.authRoot.replace('/auth', '/profile');
    return this.http.put(url, request).pipe(
      tap(() => {
        // Update local user state
        const currentUser = this.currentUserSubject.value;
        if (currentUser) {
          const updated = { ...currentUser, ...request };
          localStorage.setItem(this.STORAGE_USER, JSON.stringify(updated));
          this.currentUserSubject.next(updated);
        }
      })
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<unknown> {
    // The old token stops working with the old password, so keep the new one the server sends back.
    return this.http.post<{ token: string }>(this.authRoot.replace('/auth', '/profile/password'), { currentPassword, newPassword })
      .pipe(tap(r => localStorage.setItem(this.STORAGE_TOKEN, r.token)));
  }

  uploadPhoto(file: File): Observable<{ url: string }> {
    const url = this.authRoot.replace('/auth', '/profile/upload');
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(url, formData).pipe(
      tap((res) => {
        // Update currentUser with new profile picture URL so navbar updates immediately
        const currentUser = this.currentUserSubject.value;
        if (currentUser) {
          const updated = { ...currentUser, profilePictureUrl: res.url };
          localStorage.setItem(this.STORAGE_USER, JSON.stringify(updated));
          this.currentUserSubject.next(updated);
        }
      })
    );
  }

  private prefsQueue = createSerializer();

  /** Every read-merge-write of the preferences blob (theme and notifications) must run through here, one at a time. */
  enqueuePrefs<T>(job: () => Promise<T>): Promise<T> {
    return this.prefsQueue(job);
  }

  /** Reads the server's preferences (queued, so it never lands between another save's read and write) and refreshes the cache. */
  refreshPreferences(): Promise<string | null> {
    return this.enqueuePrefs(async () => {
      try {
        const raw = await firstValueFrom(this.http.get(this.prefsUrl, { responseType: 'text' }));
        this.cachePreferences(raw);
        return raw;
      } catch {
        return null;
      }
    });
  }

  /** Read-merge-write: fetches the stored blob, changes only `patch`'s keys, writes the full object back. Throws on failure. */
  savePreferences(patch: Record<string, unknown>): Promise<void> {
    return this.enqueuePrefs(async () => {
      const raw = await firstValueFrom(this.http.get(this.prefsUrl, { responseType: 'text' }));
      const merged = mergePrefs(raw, patch);
      await firstValueFrom(this.http.put(this.prefsUrl, JSON.parse(merged)));
      this.cachePreferences(merged);
    });
  }

  private get prefsUrl(): string {
    return this.authRoot.replace('/auth', '/Profile/preferences');
  }

  cachePreferences(raw: string): void {
    const user = this.currentUserSubject.value;
    if (!user) return;
    const updated = { ...user, preferences: raw };
    localStorage.setItem(this.STORAGE_USER, JSON.stringify(updated));
    this.currentUserSubject.next(updated);
  }

  /** Puts the cached photo URL back (used when saving a newly uploaded photo to the profile fails). */
  restoreCachedPhoto(url: string | undefined): void {
    const user = this.currentUserSubject.value;
    if (!user) return;
    const updated = { ...user, profilePictureUrl: url };
    localStorage.setItem(this.STORAGE_USER, JSON.stringify(updated));
    this.currentUserSubject.next(updated);
  }

  logout(): void {
    localStorage.removeItem(this.STORAGE_USER);
    localStorage.removeItem(this.STORAGE_TOKEN);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  isAdmin(): boolean {
    return this.currentUser?.role === 'Admin';
  }

  isAdult(): boolean {
    return this.currentUser?.role === 'Adult';
  }

  isChild(): boolean {
    return this.currentUser?.role === 'Child';
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return !!this.currentUserSubject.value;
  }

  get token(): string | null {
    return localStorage.getItem(this.STORAGE_TOKEN);
  }

  // ---- helpers ----

  // helper logic continues

  private persistAuth(res: AuthResponse): void {
    // 1. Determine the source of user data (could be top-level or nested under 'user')
    const source = (res as any).user || res;

    // 2. Extract fields with casing fallback (backend often uses PascalCase)
    const id = source.id || source.Id;
    const userName = source.userName || source.UserName;
    const email = source.email || source.Email;

    if (!id || !userName || !email) {
      console.warn('[persistAuth] Missing core user fields in response', source);
      return;
    }

    const role = source.role || source.Role || 'User';
    const profilePictureUrl = source.profilePictureUrl || source.ProfilePictureUrl;
    const phoneNumber = source.phoneNumber || source.PhoneNumber;
    const preferences = source.preferences || source.Preferences;

    const user: User = {
      id,
      userName,
      email,
      role,
      profilePictureUrl,
      phoneNumber,
      preferences
    };

    // 3. Token handling. Store it before announcing the user: subscribers (ThemeService) call the API
    // synchronously, and a request without the token gets a 401, which logs the user straight out.
    const t = res.token || res.accessToken || (res as any).Token || (res as any).AccessToken;
    if (t) localStorage.setItem(this.STORAGE_TOKEN, t);

    localStorage.setItem(this.STORAGE_USER, JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  private readUserFromStorage(): User | null {
    const raw = localStorage.getItem(this.STORAGE_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }
}
