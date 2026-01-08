import { Injectable } from '@angular/core';
import { BehaviorSubject, filter, take } from 'rxjs';
import { AuthService } from './auth.service';

export type Theme = 'light' | 'dark';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private themeSubject = new BehaviorSubject<Theme>('dark');
    theme$ = this.themeSubject.asObservable();

    constructor(private authService: AuthService) {
        // 1. Initial load from local storage (fastest)
        const saved = localStorage.getItem('app-theme') as Theme;
        if (saved) {
            this.themeSubject.next(saved);
        }

        // 2. Load from User Preferences (overrides local storage once user is known)
        this.authService.currentUser$.pipe(
            filter(user => !!user),
            take(1)
        ).subscribe(user => {
            if (user?.preferences) {
                try {
                    const prefs = JSON.parse(user.preferences);
                    if (prefs.theme === 'child') {
                        // Special handling for child theme if needed, but usually controlled via class
                        // this.setTheme('light'); 
                    }
                    if (prefs.darkMode !== undefined) {
                        const theme: Theme = prefs.darkMode ? 'dark' : 'light';
                        this.setTheme(theme);
                    }
                } catch (e) {
                    console.error('Failed to parse user preferences for theme', e);
                }
            }
        });

        // Apply theme globally whenever it changes
        this.theme$.subscribe(theme => {
            document.documentElement.setAttribute('data-theme', theme);
        });
    }

    toggleTheme() {
        const current = this.themeSubject.value;
        const next = current === 'dark' ? 'light' : 'dark';
        this.setTheme(next);
    }

    setTheme(theme: Theme) {
        this.themeSubject.next(theme);
        localStorage.setItem('app-theme', theme);
        this.syncThemeToBackend(theme);
    }

    private syncThemeToBackend(theme: Theme) {
        // Only sync if user is logged in
        this.authService.currentUser$.pipe(
            take(1),
            filter(user => !!user)
        ).subscribe(user => {
            if (!user) return;
            const currentPrefs = user.preferences ? JSON.parse(user.preferences) : {};
            const nextPrefs = { ...currentPrefs, darkMode: theme === 'dark' };

            // Avoid redundant updates if preferences already match
            if (currentPrefs.darkMode !== nextPrefs.darkMode) {
                this.authService.updatePreferences(nextPrefs).subscribe({
                    error: (err) => console.warn('Failed to sync theme to backend', err)
                });
            }
        });
    }

    get currentTheme() {
        return this.themeSubject.value;
    }
}
