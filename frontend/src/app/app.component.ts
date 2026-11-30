import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { ThemeService } from './services/theme.service';
import { ToastHostComponent } from './ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, ToastHostComponent],
  template: `
    <div class="app-container" [attr.data-theme]="themeService.theme$ | async">


      <main class="app-content">
        <router-outlet></router-outlet>
      </main>
    </div>
    <ui-toast-host />
  `,
  styles: [`
    :host { display:block; }
    .app-container { min-height: 100vh; display: flex; flex-direction: column; }
    
    /* Default Dark Theme Styles */
    .topnav{
      position: sticky;
      top: 0;
      z-index: 30;
      height: 56px;
      display:flex;
      align-items:center;
      justify-content:space-between;
      padding: 0 16px;
      background: rgba(10,12,18,0.55);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid rgba(255,255,255,0.08);
      transition: background 0.3s, border-color 0.3s;
    }
    .brand{ display:flex; align-items:center; gap:10px; color: rgba(245,245,245,0.92); text-decoration:none; }
    .logo{ width:34px;height:34px;border-radius:12px; display:grid;place-items:center; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.10); font-weight:800; }
    .brand-text{ display:flex; flex-direction:column; line-height:1.05; }
    .brand-name{ font-weight:800; letter-spacing:.02em; }
    .brand-sub{ font-size:.78rem; color: rgba(156,167,195,0.9); margin-top:2px; }
    .links{ display:flex; gap:10px; align-items:center; }
    .links a{ color: rgba(168,179,207,0.9); text-decoration:none; padding: 8px 12px; border-radius: 999px; border: 1px solid transparent; background: transparent; transition: .15s ease; font-size: .9rem; }
    .links a:hover{ color: rgba(245,245,245,0.92); background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.10); transform: translateY(-1px); }
    .links a.active{ color: rgba(245,245,245,0.92); background: rgba(56,189,248,0.12); border-color: rgba(56,189,248,0.20); }
    .app-content{ padding: 0; flex: 1; }

    /* Light Theme Overrides */
    .app-container[data-theme='light'] .topnav {
        background: rgba(255,255,255,0.85);
        border-bottom: 1px solid rgba(0,0,0,0.1);
    }
    .app-container[data-theme='light'] .brand { color: #1e293b; }
    .app-container[data-theme='light'] .logo { background: rgba(0,0,0,0.05); border: 1px solid rgba(0,0,0,0.1); color: #0f172a; }
    .app-container[data-theme='light'] .brand-sub { color: #64748b; }
    .app-container[data-theme='light'] .links a { color: #64748b; }
    .app-container[data-theme='light'] .links a:hover { color: #0f172a; background: rgba(0,0,0,0.05); border-color: rgba(0,0,0,0.1); }
    .app-container[data-theme='light'] .links a.active { color: #0891b2; background: rgba(6,182,212,0.1); border-color: rgba(6,182,212,0.3); }
    .app-container[data-theme='light'] { background-color: transparent !important; } /* Allow global background */
  `]
})
export class AppComponent {
  constructor(
    private authService: AuthService,
    public themeService: ThemeService
  ) { }

  get isAdmin(): boolean {
    return this.authService.currentUser?.role === 'Admin';
  }
}
