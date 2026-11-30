import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, firstValueFrom, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { ThemeState, ThemeSync, mergeThemePrefs, parseThemePrefs } from '../theme/theme-prefs';

/** localStorage key; the inline script in index.html reads the same key before Angular boots. */
const STORAGE_KEY = 'iotendra-theme';

/** Thin Angular wrapper: applies the theme to <html> and stores it; backend decisions live in ThemeSync. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private prefsUrl = `${environment.apiUrl}/Profile/preferences`;

  private media = window.matchMedia('(prefers-color-scheme: dark)');
  private systemDark = signal(this.media.matches);

  readonly state = signal<ThemeState>(parseThemePrefs(readStorage()));
  readonly effectiveMode = computed<'light' | 'dark'>(() => {
    const mode = this.state().mode;
    return mode === 'system' ? (this.systemDark() ? 'dark' : 'light') : mode;
  });

  private sync = new ThemeSync(
    {
      get: () => firstValueFrom(this.http.get(this.prefsUrl, { responseType: 'text' })),
      put: body => firstValueFrom(this.http.put(this.prefsUrl, body)),
    },
    () => this.state(),
    console.warn,
    // One queue for every writer of the preferences blob; the cache follows what was written.
    { serialize: job => this.auth.enqueuePrefs(job), onSaved: merged => this.auth.cachePreferences(merged) },
  );

  constructor() {
    this.apply();
    this.media.addEventListener('change', e => {
      this.systemDark.set(e.matches);
      this.apply();
    });

    // When someone logs in, their saved theme (if they have one) wins over this browser's.
    this.auth.currentUser$
      .pipe(
        map(user => user?.id ?? null),
        distinctUntilChanged(),
      )
      .subscribe(id => {
        if (!id) return;
        this.sync.loadForLogin().then(saved => {
          if (saved) this.applyState(saved);
        });
      });
  }

  /** Changes the theme: applies it to <html>, stores it locally, then saves it to the profile when logged in. */
  set(partial: Partial<ThemeState>): void {
    this.sync.noteLocalChange();
    this.applyState({ ...this.state(), ...partial });
    if (this.auth.isLoggedIn) void this.sync.save();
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
