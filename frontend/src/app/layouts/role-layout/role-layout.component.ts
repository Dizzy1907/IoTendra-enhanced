import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-role-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="cyberbell" [attr.data-theme]="theme$ | async">
      <!-- TOP NAVIGATION BAR -->
      <nav class="cyber-nav">
        <div class="nav-left">
           <button class="nav-icon-btn"><svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
           <div class="nav-links-group">
            <a class="nav-link" [routerLink]="['/' + userRole + '/home']" routerLinkActive="active">Home</a>
            <a class="nav-link" [routerLink]="['/' + userRole + '/tour']" routerLinkActive="active">Tour</a>
             <a class="nav-link" [routerLink]="['/' + userRole + '/scenes']" routerLinkActive="active">Scenes</a>
            <a class="nav-link" *ngIf="isAdmin" [routerLink]="['/' + userRole + '/security']" routerLinkActive="active">Security</a>
            <a class="nav-link" [routerLink]="['/' + userRole + '/profile']" routerLinkActive="active">Profile</a>
            <a class="nav-link" *ngIf="isAdmin" [routerLink]="['/' + userRole + '/devices']" routerLinkActive="active">Devices</a>
            <a class="nav-link" *ngIf="isAdmin" [routerLink]="['/' + userRole + '/roles']" routerLinkActive="active">Roles</a>
            <a class="nav-link" *ngIf="isAdmin" [routerLink]="['/' + userRole + '/sub-accounts']" routerLinkActive="active">Sub-Accounts</a>
          </div>
        </div>
        <div class="nav-right">
           <div class="user-avatars" [routerLink]="['/' + userRole + '/profile']" style="cursor:pointer">
              <img [src]="(currentUser$ | async)?.profilePictureUrl || 'https://i.pravatar.cc/150?u=1'" class="avatar">
           </div>
           <button class="nav-icon-btn theme-switch" (click)="toggleTheme()">
              <ng-container *ngIf="(theme$ | async) === 'dark'; else moonIcon">
                 <!-- Sun Icon (Switch to Light) -->
                 <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
              </ng-container>
              <ng-template #moonIcon>
                 <!-- Moon Icon (Switch to Dark) -->
                 <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </ng-template>
           </button>
           <button class="nav-icon-btn small logout" title="Logout" (click)="logout()">
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
           </button>
        </div>
      </nav>

      <!-- MAIN CONTENT AREA -->
      <router-outlet></router-outlet>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host { 
      display: block; 
      font-family: 'Outfit', sans-serif; 
      min-height: 100vh;
      padding-top: 80px; /* Space for fixed navbar */
    }
    .cyber-shell { min-height: 100vh; color: var(--txt); }
    
    /* STICKY NAV */
    .cyber-nav {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 40px;
      background: rgba(10, 14, 23, 0.95);
      backdrop-filter: blur(20px);
      border-bottom: 1px solid rgba(59, 130, 246, 0.1);
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      transition: all 0.3s ease;
    }
    .nav-left { display: flex; align-items: center; gap: 20px; }
    .nav-links-group { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display: grid; place-items: center; transition: all 0.2s; }
    .nav-icon-btn:hover { color: #fff; transform: scale(1.1); }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill: none; stroke-width: 2; }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }

    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); margin-left: -10px; transition: all 0.2s; }
    .avatar:first-child { margin-left: 0; }
    .user-avatars:hover .avatar { transform: scale(1.1); border-color: var(--pri); }

    /* High Visibility Theme Toggle */
    .theme-switch {
      width: 44px; height: 44px;
      background: var(--bg-card);
      border: 2px solid var(--bord);
      border-radius: 50%;
      color: var(--pri);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      display: grid; place-items: center;
      position: relative;
      overflow: hidden;
    }
    .theme-switch::before {
      content: ''; position: absolute; inset: 0; background: var(--pri); opacity: 0; transition: opacity .3s;
    }
    .theme-switch:hover {
      transform: scale(1.1);
      box-shadow: 0 0 25px var(--pri);
      border-color: var(--pri);
    }
    .theme-switch:hover svg {
      animation: sun-spin 4s linear infinite;
    }
    @keyframes sun-spin { from { transform: rotate(0deg); } to { transform: rotate(180deg); } }
    
    .theme-switch svg { width: 24px; height: 24px; stroke-width: 2; position: relative; z-index: 2; }
  `]
})
export class RoleLayoutComponent {
  currentUser$ = this.authService.currentUser$;
  theme$ = this.themeService.theme$;

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private router: Router
  ) { }

  get userRole(): string {
    const role = this.authService.currentUser?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  get isAdmin(): boolean {
    return this.authService.currentUser?.role === 'Admin';
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  logout(): void {
    this.authService.logout();
  }
}
