import { Component, Input, EventEmitter, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ThemeService } from '../../../services/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="cyber-nav">
      <div class="nav-left">
         <button class="nav-icon-btn back-home" [routerLink]="['/' + userRole + '/home']">
           <svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
         </button>
         <div class="nav-links-row">
           <a class="nav-link" [routerLink]="['/' + userRole + '/home']" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">Home</a>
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
            <img [src]="profilePicUrl" class="avatar">
         </div>
         <button class="nav-icon-btn small logout" title="Logout" (click)="logout()">
            <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
         </button>
         <button class="nav-icon-btn theme-switch" (click)="themeService.toggleTheme()">
            <ng-container *ngIf="(themeService.theme$ | async) === 'dark'; else moonIcon">
               <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
            </ng-container>
            <ng-template #moonIcon>
               <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            </ng-template>
         </button>
      </div>
    </nav>
  `,
  styles: [`
    /* --- NEW ELEGANT NAVBAR --- */
    .cyber-nav {
      position: fixed;
      top: 20px; /* Floating from top */
      left: 50%;
      transform: translateX(-50%);
      width: 95%;
      max-width: 1400px;
      z-index: 1000;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 30px;
      border-radius: 24px;
      /* Glassmorphism Base */
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
      transition: all 0.3s ease;
    }

    /* Child Theme Override - Light & Playful */
    :host-context(.child-theme) .cyber-nav {
      background: rgba(255, 255, 255, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.6);
      box-shadow: 0 10px 30px rgba(100, 116, 139, 0.1);
    }
    :host-context(.child-theme[data-theme='dark']) .cyber-nav {
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    /* NAV LINKS ROW - The "Pill" Container */
    .nav-links-row { 
      display: flex; 
      align-items: center; 
      gap: 10px; 
      background: rgba(255, 255, 255, 0.12); /* More visible container */
      padding: 6px; 
      border-radius: 99px; 
      border: 1px solid rgba(255, 255, 255, 0.2);
      box-shadow: inset 0 2px 4px rgba(0,0,0,0.1); /* Inset depth */
    }
    :host-context(.child-theme) .nav-links-row {
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.15);
      box-shadow: 0 4px 15px rgba(0,0,0,0.05);
    }
    :host-context(.child-theme[data-theme='dark']) .nav-links-row {
      background: rgba(0,0,0,0.4);
      border: 1px solid rgba(255,255,255,0.1);
    }

    /* LINKS - Standard & Dark Mode Defaults */
    .nav-link { 
      color: #ffffff; /* Pure White for max contrast on dark */
      text-decoration: none; 
      font-weight: 700; /* Bolder */
      font-size: 0.95rem;
      padding: 10px 24px;
      border-radius: 99px;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      letter-spacing: 0.5px;
      opacity: 0.9;
    }
    
    /* Child Theme Light Mode Text */
    :host-context(.child-theme) .nav-link {
       color: #334155; /* Dark Slate for Light Mode - High Contrast */
       opacity: 1;
    }
    /* Child Theme Dark Mode Text */
    :host-context(.child-theme[data-theme='dark']) .nav-link {
       color: #e2e8f0; /* Light Grey for Dark Mode */
    }

    /* ACTIVE STATE - High Visibility */
    .nav-link.active { 
      color: #fff; 
      background: var(--pri); 
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.5);
      opacity: 1;
      transform: translateY(-1px);
    }
    
    /* Child Theme Active */
    :host-context(.child-theme) .nav-link.active {
       background: linear-gradient(135deg, #FF3CAC, #784BA0);
       box-shadow: 0 4px 15px rgba(255, 60, 172, 0.5);
       color: #fff;
    }

    /* HOVER STATES - Distinct Buttons */
    .nav-link:hover:not(.active) { 
      color: #fff; 
      background: rgba(255,255,255,0.2); /* Clearer hover bg */
      opacity: 1;
    }
    :host-context(.child-theme) .nav-link:hover:not(.active) { 
      color: #0f172a; 
      background: rgba(0,0,0,0.08); /* Darker hover for light mode */
    }
    :host-context(.child-theme[data-theme='dark']) .nav-link:hover:not(.active) {
       background: rgba(255,255,255,0.15);
       color: #fff;
    }

    /* No underline */
    .nav-link::after { display: none; }


    /* ICONS & BUTTONS */
    .nav-left, .nav-right { display: flex; align-items: center; gap: 20px; }
    
    .nav-icon-btn { 
      background: rgba(255,255,255,0.1); 
      width: 40px; height: 40px;
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.1); 
      color: #fff; 
      cursor: pointer; 
      display: grid; place-items: center;
      transition: all 0.2s;
    }
    .nav-icon-btn:hover { background: rgba(255,255,255,0.25); color: #fff; transform: translateY(-2px); border-color: rgba(255,255,255,0.3); box-shadow: 0 0 15px rgba(255,255,255,0.1); }
    
    :host-context(.child-theme) .nav-icon-btn { background: rgba(255,255,255,0.8); color: #334155; border: 2px solid #fbcfe8; }
    :host-context(.child-theme) .nav-icon-btn:hover { background: #fff; color: #db2777; border-color: #db2777; }

    .nav-icon-btn svg { width: 22px; height: 22px; stroke-width: 2.5; stroke: currentColor; fill:none; }

    .theme-switch {
      /* Inherit standard btn styles for visibility */
    }

    /* AVATAR */
    .user-avatars { display: flex; align-items: center; padding: 4px; border-radius: 50%; border: 2px solid transparent; transition: .3s; }
    .user-avatars:hover { border-color: var(--pri); }
    .avatar { 
      width: 42px; height: 42px; 
      border-radius: 50%; 
      object-fit: cover;
      box-shadow: 0 4px 10px rgba(0,0,0,0.2);
    }
    
    /* Hide scrollbar if needed */
    ::-webkit-scrollbar { display:none; }  `]
})
export class NavbarComponent implements OnInit {
  @Input() activeLink: string = '';
  profilePicUrl: string = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2RiZTdlNyI+PHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyczQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxNy41MiAyIDEyIDJ6bTAgM2MzLjMxIDAgNiAyLjY5IDYgNnMtMi42OSA2LTYgNi02LTIuNjktNi02IDIuNjktNiA2LTZ6bTAgMTQuMmMtMi41IDAtNC43MS0xLjI4LTYtMy4yMi4wMy0xLjk5IDQtMy4wOCA2LTMuMDhzNS45NyAxLjA5IDYgMy4wOGMtMS4yOSAxLjk0LTMuNSAzLjIyLTYgMy4yMnoiLz48L3N2Zz4=';

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      if (user?.profilePictureUrl) {
        this.profilePicUrl = this.resolveUrl(user.profilePictureUrl);
      } else {
        this.profilePicUrl = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2RiZTdlNyI+PHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyczQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxNy41MiAyIDEyIDJ6bTAgM2MzLjMxIDAgNiAyLjY5IDYgNnMtMi42OSA2LTYgNi02LTIuNjktNi02IDIuNjktNiA2LTZ6bTAgMTQuMmMtMi41IDAtNC43MS0xLjI4LTYtMy4yMi4wMy0xLjk5IDQtMy4wOCA2LTMuMDhzNS45NyAxLjA5IDYgMy4wOGMtMS4yOSAxLjk0LTMuNSAzLjIyLTYgMy4yMnoiLz48L3N2Zz4=';
      }
    });
  }

  resolveUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;

    // Backend path - append timestamp to beat cache
    // We use a simplified approach: we assume if the user object emitted, 
    // it triggers a refresh. We append a persistent timestamp or just random?
    // Random is bad for performance/flicker. 
    // We use the current time as a version stamp specific to this emission.
    const baseUrl = `http://localhost:5083${url}`;
    return `${baseUrl}?v=${new Date().getTime()}`;
  }

  get userRole(): string {
    const role = this.authService.currentUser?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  get isAdmin(): boolean {
    return this.authService.currentUser?.role === 'Admin';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
