import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Subject, distinctUntilChanged, map, switchMap, catchError, EMPTY } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { ThemeState, mergeThemePrefs, parseThemePrefs } from '../theme/theme-prefs';

/** localStorage key; the inline script in index.html reads the same key before Angular boots. */
const STORAGE_KEY = 'iotendra-theme';
const THEME_KEYS = ['themeMode', 'accent', 'colorblind', 'darkMode'];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private prefsUrl = `${environment.apiUrl}/Profile/preferences`;

  private media = window.matchMedia('(prefers-color-scheme: dark)');
  private systemDark = signal(this.media.matches);
  private saves = new Subject<void>();

  readonly state = signal<ThemeState>(parseThemePrefs(readStorage()));
  readonly effectiveMode = computed<'light' | 'dark'>(() => {
    const mode = this.state().mode;
    return mode === 'system' ? (this.systemDark() ? 'dark' : 'light') : mode;
  });

  constructor() {
    this.apply();
    this.media.addEventListener('change', e => {
      this.systemDark.set(e.matches);
      this.apply();
    });

    // Read-merge-write: the preferences blob also holds notification settings, so never PUT a partial object.
    this.saves
      .pipe(
        switchMap(() =>
          this.http.get(this.prefsUrl, { responseType: 'text' }).pipe(
            switchMap(raw => this.http.put(this.prefsUrl, JSON.parse(mergeThemePrefs(raw, this.state())))),
            catchError(() => EMPTY),
          ),
        ),
      )
      .subscribe();

    // When someone logs in, their saved theme (if they have one) wins over this browser's.
    this.auth.currentUser$
      .pipe(
        map(user => user?.id ?? null),
        distinctUntilChanged(),
        switchMap(id =>
          id ? this.http.get(this.prefsUrl, { responseType: 'text' }).pipe(catchError(() => EMPTY)) : EMPTY,
        ),
      )
      .subscribe(raw => {
        if (hasThemeKeys(raw)) this.applyState(parseThemePrefs(raw));
      });
  }

  /** Changes the theme: applies it to <html>, stores it locally, then saves it to the profile when logged in. */
  set(partial: Partial<ThemeState>): void {
    this.applyState({ ...this.state(), ...partial });
    if (this.auth.isLoggedIn) this.saves.next();
  }

  private applyState(next: ThemeState): void {
    this.state.set(next);
    this.apply();
    try {
      localStorage.setItem(STORAGE_KEY, mergeThemePrefs(null, next));
    } catch {
      /* storage unavailable: theme still applies for this session */
    }
  }

  private apply(): void {
    const root = document.documentElement;
    const { accent, colorblind } = this.state();
    root.setAttribute('data-mode', this.effectiveMode());
    root.setAttribute('data-accent', accent);
    if (colorblind) root.setAttribute('data-cb', 'on');
    else root.removeAttribute('data-cb');
  }

  // --- Compatibility for pages not yet rebuilt (home, profile, navbar, layouts...). Delete once they are. ---

  /** @deprecated use `effectiveMode()` */
  readonly theme$ = toObservable(this.effectiveMode);

  /** @deprecated use `effectiveMode()` */
  get currentTheme(): 'light' | 'dark' {
    return this.effectiveMode();
  }

  /** @deprecated use `set({ mode })` */
  toggleTheme(): void {
    this.set({ mode: this.effectiveMode() === 'dark' ? 'light' : 'dark' });
  }

  /** @deprecated use `set({ mode })` */
  setTheme(theme: 'light' | 'dark'): void {
    this.set({ mode: theme });
  }
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function hasThemeKeys(raw: string): boolean {
  try {
    const prefs: unknown = JSON.parse(raw);
    return !!prefs && typeof prefs === 'object' && THEME_KEYS.some(k => k in prefs);
  } catch {
    return false;
  }
}
