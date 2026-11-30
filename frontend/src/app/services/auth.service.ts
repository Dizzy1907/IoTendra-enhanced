import { Injectable, InjectionToken, Optional, Inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, firstValueFrom, tap, map } from 'rxjs';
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
  allowedRoomIds?: string[];
}

export interface RegisterRequest {
  userName: string;
  email: string;
  password: string;
}

export interface SetPasswordRequest {
  username: string;
  newPassword: string;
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
  allowedRoomIds?: string[];
  // Potential PascalCase versions
  Id?: string;
  UserName?: string;
  Email?: string;
  Role?: string;
  ProfilePictureUrl?: string;
  PhoneNumber?: string;
  Preferences?: string;
  AllowedRoomIds?: string[];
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
    const normalizedBase = (baseUrl ?? 'http://localhost:5083').replace(/\/+$/, '');
    this.authRoot = `${normalizedBase}/api/auth`;
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authRoot}/register`, request).pipe(
      tap(res => this.persistAuth(res))
    );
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

  setPassword(request: SetPasswordRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authRoot}/set-password`, request).pipe(
      tap(res => res.token && this.persistAuth(res))
    );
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

  getPreferences(): Observable<any> {
    // Return local state as observable if available, otherwise fetch user details
    const user = this.currentUserSubject.value;
    if (user?.preferences) {
      try {
        return new BehaviorSubject(JSON.parse(user.preferences));
      } catch { }
    }
    // Fallback: If we needed to fetch fresh, we would call an endpoint. 
    // For now, we rely on the user object being up to date.
    return new BehaviorSubject({});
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

  updatePreferences(settings: any): Observable<any> {
    const userId = this.currentUserSubject.value?.id;
    if (!userId) return new Observable(obs => obs.error('No user logged in'));

    // Update local state immediately
    const user = this.currentUserSubject.value;
    if (user) {
      user.preferences = JSON.stringify(settings);
      localStorage.setItem(this.STORAGE_USER, JSON.stringify(user));
      this.currentUserSubject.next(user);
    }

    return this.http.put(`${this.authRoot.replace('/auth', '/Security')}/user/${userId}/preferences`, {
      preferences: JSON.stringify(settings)
    });
  }

  updateUserPreferences(userId: string, prefs: any): Observable<any> {
    return this.http.put(`${this.authRoot.replace('/auth', '/Security')}/user/${userId}/preferences`, {
      preferences: JSON.stringify(prefs)
    }).pipe(tap(() => {
      // If updating self, sync local state
      if (this.currentUserSubject.value?.id === userId) {
        const user = this.currentUserSubject.value;
        user.preferences = JSON.stringify(prefs);
        localStorage.setItem(this.STORAGE_USER, JSON.stringify(user));
        this.currentUserSubject.next(user);
      }
    }));
  }

  // ===== Permission Checking Methods =====

  /**
   * Get all permissions for the current user from the backend
   */
  getUserPermissions(): Observable<string[]> {
    const userId = this.currentUserSubject.value?.id;
    if (!userId) return new Observable(obs => obs.error('No user logged in'));

    const url = this.authRoot.replace('/auth', '/api/permissions/user');
    return this.http.get<string[]>(`${url}/${userId}`);
  }

  /**
   * Check if the current user has a specific permission
   */
  hasPermission(permissionName: string): Observable<boolean> {
    return this.getUserPermissions().pipe(
      map(permissions => permissions.includes(permissionName))
    );
  }

  /**
   * Get the current user's role type
   */
  getUserRole(): string | null {
    return this.currentUserSubject.value?.role || null;
  }

  /**
   * Check if user is Admin
   */
  isAdmin(): boolean {
    return this.getUserRole() === 'Admin';
  }

  /**
   * Check if user is Adult
   */
  isAdult(): boolean {
    return this.getUserRole() === 'Adult';
  }

  /**
   * Check if user is Child
   */
  isChild(): boolean {
    return this.getUserRole() === 'Child';
  }

  /**
   * Check if user can access a specific room
   */
  canAccessRoom(roomId: string): boolean {
    const user = this.currentUserSubject.value;
    if (!user) return false;

    // Admin can access all rooms
    if (this.isAdmin()) return true;

    // Adult can access all rooms except restricted ones (if any)
    if (this.isAdult()) return true;

    // Child can only access allowed rooms
    if (this.isChild()) {
      if (!user.allowedRoomIds || user.allowedRoomIds.length === 0) {
        return false;
      }
      return user.allowedRoomIds.includes(roomId);
    }

    return false;
  }

  /**
   * Check if user can control a specific device
   */
  canControlDevice(deviceId: string, roomId?: string): boolean {
    const user = this.currentUserSubject.value;
    if (!user) return false;

    // Admin can control all devices
    if (this.isAdmin()) return true;

    // Adult can control all devices
    if (this.isAdult()) return true;

    // Child can only control devices in allowed rooms
    if (this.isChild() && roomId) {
      return this.canAccessRoom(roomId);
    }

    return false;
  }

  /**
   * Check if user can manage roles and users
   */
  canManageUsers(): boolean {
    return this.isAdmin();
  }

  /**
   * Check if user can manage devices and rooms
   */
  canManageDevices(): boolean {
    return this.isAdmin() || this.isAdult();
  }

  /**
   * Get filtered rooms based on user permissions
   */
  getAccessibleRooms(allRooms: any[]): any[] {
    if (this.isAdmin() || this.isAdult()) {
      return allRooms;
    }

    if (this.isChild()) {
      const user = this.currentUserSubject.value;
      if (!user?.allowedRoomIds || user.allowedRoomIds.length === 0) {
        return [];
      }
      return allRooms.filter(room => user.allowedRoomIds!.includes(room.id));
    }

    return [];
  }

  logout(): void {
    localStorage.removeItem(this.STORAGE_USER);
    localStorage.removeItem(this.STORAGE_TOKEN);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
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

    // 3. Extract AllowedRoomIds
    let allowedRoomIds: string[] = [];
    const rawRoomIds = source.allowedRoomIds || source.AllowedRoomIds;

    if (rawRoomIds && Array.isArray(rawRoomIds)) {
      allowedRoomIds = rawRoomIds;
    } else if (preferences) {
      try {
        const prefs = JSON.parse(preferences);
        if (prefs.allowedRoomIds) {
          allowedRoomIds = Array.isArray(prefs.allowedRoomIds)
            ? prefs.allowedRoomIds
            : [prefs.allowedRoomIds];
        }
      } catch (e) {
        // Silent catch for parse error
      }
    }

    const user: User = {
      id,
      userName,
      email,
      role,
      profilePictureUrl,
      phoneNumber,
      preferences,
      allowedRoomIds
    };

    // 4. Token handling. Store it before announcing the user: subscribers (ThemeService) call the API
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
      const user = JSON.parse(raw) as User;
      // Ensure allowedRoomIds is properly parsed if it exists in preferences
      if (user.preferences && (!user.allowedRoomIds || user.allowedRoomIds.length === 0)) {
        try {
          const prefs = JSON.parse(user.preferences);
          if (prefs.allowedRoomIds && Array.isArray(prefs.allowedRoomIds)) {
            user.allowedRoomIds = prefs.allowedRoomIds;

          }
        } catch (e) {
          // Failed to parse preferences
        }
      }
      return user;
    } catch {
      return null;
    }
  }
}
