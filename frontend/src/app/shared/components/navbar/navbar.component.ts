import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ThemeService } from '../../../services/theme.service';

@Component({
    selector: 'app-navbar',
    standalone: true,
    imports: [CommonModule, RouterLink, RouterLinkActive],
    template: `
    <nav class="cyber-nav">
      <div class="nav-left">
         <button class="nav-icon-btn back-home" routerLink="/home">
           <svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
         </button>
         <div class="nav-links-row">
           <a class="nav-link" routerLink="/home" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">Home</a>
           <a class="nav-link" routerLink="/tour" routerLinkActive="active">Tour</a>
           <a class="nav-link" routerLink="/scenes" routerLinkActive="active">Scenes</a>
           <a class="nav-link" routerLink="/security" routerLinkActive="active">Security</a>
           <a class="nav-link" routerLink="/profile" routerLinkActive="active">Profile</a>
           <a class="nav-link" routerLink="/devices" routerLinkActive="active">Devices</a>
           <a class="nav-link" routerLink="/roles" routerLinkActive="active">Roles</a>
           <a class="nav-link" routerLink="/sub-accounts" routerLinkActive="active">Sub-Accounts</a>
         </div>
      </div>
      <div class="nav-right">
         <div class="user-avatars">
            <img [src]="(authService.currentUser$ | async)?.profilePictureUrl || 'https://i.pravatar.cc/150?u=1'" class="avatar">
         </div>
         <button class="theme-switch" (click)="themeService.toggleTheme()">
            <svg *ngIf="(themeService.theme$ | async) === 'light'" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
            <svg *ngIf="(themeService.theme$ | async) === 'dark'" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
         </button>
      </div>
    </nav>
  `,
    styles: [`
    .cyber-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; padding: 20px 40px; }
    .nav-left { display: flex; align-items: center; gap: 20px; }
    .nav-links-row { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display:grid; place-items:center; }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill:none; stroke-width: 2; }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; white-space: nowrap; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }

    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); }

    .theme-switch { background: transparent; border: none; color: var(--txt); cursor: pointer; }
    .theme-switch svg { width: 20px; height: 20px; }
  `]
})
export class NavbarComponent {
    @Input() activeLink: string = '';

    constructor(
        public authService: AuthService,
        public themeService: ThemeService
    ) { }
}
