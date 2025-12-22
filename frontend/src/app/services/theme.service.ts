import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type Theme = 'light' | 'dark';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private themeSubject = new BehaviorSubject<Theme>('dark');
    theme$ = this.themeSubject.asObservable();

    constructor() {
        // Load from local storage or default to dark
        const saved = localStorage.getItem('app-theme') as Theme;
        if (saved) {
            this.themeSubject.next(saved);
        }

        // Apply theme globally
        this.theme$.subscribe(theme => {
            document.documentElement.setAttribute('data-theme', theme);
        });
    }

    toggleTheme() {
        const current = this.themeSubject.value;
        const next = current === 'dark' ? 'light' : 'dark';
        this.themeSubject.next(next);
        localStorage.setItem('app-theme', next);
    }

    setTheme(theme: Theme) {
        this.themeSubject.next(theme);
        localStorage.setItem('app-theme', theme);
    }

    get currentTheme() {
        return this.themeSubject.value;
    }
}
