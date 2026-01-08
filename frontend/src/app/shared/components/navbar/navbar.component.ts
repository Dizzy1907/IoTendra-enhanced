import { Component, Input, EventEmitter, Output, OnInit, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService, User } from '../../../services/auth.service';
import { ThemeService } from '../../../services/theme.service';
import { DashboardApiService, NotificationDto } from '../../../services/dashboard-api.service';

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
           <a class="nav-link" [routerLink]="['/' + userRole + '/tour']" routerLinkActive="active">Tour</a>
           <a class="nav-link" [routerLink]="['/' + userRole + '/scenes']" routerLinkActive="active">Scenes</a>
           <a class="nav-link" *ngIf="canViewRules" [routerLink]="['/' + userRole + '/rules']" routerLinkActive="active">Rules</a>
            <a class="nav-link" *ngIf="canViewDevices" [routerLink]="['/' + userRole + '/devices']" routerLinkActive="active">Devices</a>
            <a class="nav-link" *ngIf="canViewSubAccounts" [routerLink]="['/' + userRole + '/sub-accounts']" routerLinkActive="active">Sub-Accounts</a>
            <a class="nav-link" *ngIf="canViewSecurity" [routerLink]="['/' + userRole + '/security']" routerLinkActive="active">Security</a>
          </div>
      </div>
      <div class="nav-right">
         <!-- NOTIFICATION BELL -->
         <div class="nav-item-wrapper" (clickOutside)="showNotifications = false">
            <button class="nav-icon-btn bell-btn" (click)="toggleNotifications($event)" [class.has-new]="notifications.length > 0">
               <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
               <span class="badge" *ngIf="notifications.length > 0">{{notifications.length}}</span>
            </button>
            
            <!-- NOTIFICATION DROPDOWN -->
            <div class="dropdown-menu notif-menu" *ngIf="showNotifications">
               <div class="dd-header">
                  <span>Notifications</span>
                  <button class="dd-action" (click)="markAllRead()">Mark all read</button>
               </div>
               <div class="dd-list">
                  <div class="dd-item notif-item" *ngFor="let n of notifications">
                     <div class="ni-icon" [ngClass]="n.type">
                        <svg *ngIf="n.type==='alert' || n.type==='warning'" viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 14h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
                        <svg *ngIf="n.type==='info'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                     </div>
                     <div class="ni-body">
                        <div class="ni-title">{{n.title}}</div>
                        <div class="ni-msg">{{n.message}}</div>
                        <div class="ni-time">{{n.time}}</div>
                     </div>
                     <button class="ni-dismiss" (click)="dismiss(n.id, $event)" title="Dismiss">×</button>
                  </div>
                  <div class="empty-state" *ngIf="notifications.length === 0">
                     <span>No new notifications</span>
                  </div>
               </div>
            </div>
         </div>

         <!-- THEME SWITCH -->
         <button class="nav-icon-btn theme-switch" (click)="themeService.toggleTheme()">
            <ng-container *ngIf="(themeService.theme$ | async) === 'dark'; else moonIcon">
               <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
            </ng-container>
            <ng-template #moonIcon>
               <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            </ng-template>
         </button>

         <!-- PROFILE DROPDOWN -->
         <div class="nav-item-wrapper" (clickOutside)="showProfileMenu = false">
             <div class="user-avatars" (click)="toggleProfileMenu($event)">
                <img [src]="profilePicUrl" (error)="handleImageError($event)" class="avatar">
             </div>
             
             <div class="dropdown-menu profile-menu" *ngIf="showProfileMenu">
                <div class="dd-user-info">
                   <span class="u-name">{{currentUser?.userName || userRole}}</span>
                   <span class="u-email">{{currentUser?.email || 'user@iotendra.com'}}</span>
                </div>
                <div class="dd-divider"></div>
                <a class="dd-item" [routerLink]="['/' + userRole + '/profile']" (click)="showProfileMenu = false">
                   <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                   Profile
                </a>
                <div class="dd-divider"></div>
                <button class="dd-item logout-red" (click)="logout()">
                   <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                   Logout
                </button>
             </div>
         </div>
      </div>
    </nav>
  `,
  styles: [`
    /* --- NEW ELEGANT NAVBAR --- */
    .cyber-nav {
      position: fixed;
      top: 20px;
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
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
      transition: all 0.3s ease;
    }

    /* Child Theme Override */
    :host-context(.child-theme) .cyber-nav {
      background: rgba(255, 255, 255, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.6);
      box-shadow: 0 10px 30px rgba(100, 116, 139, 0.1);
    }
    :host-context(.child-theme[data-theme='dark']) .cyber-nav {
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .nav-links-row { 
      display: flex; 
      align-items: center; 
      gap: 10px; 
      background: rgba(255, 255, 255, 0.12);
      padding: 6px; 
      border-radius: 99px; 
      border: 1px solid rgba(255, 255, 255, 0.2);
      box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);
    }
    :host-context(.child-theme) .nav-links-row {
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.15);
      box-shadow: 0 4px 15px rgba(0,0,0,0.05);
    }
    :host-context(.child-theme[data-theme='dark']) .nav-links-row {
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .nav-link { 
      color: #ffffff;
      text-decoration: none; 
      font-weight: 700;
      font-size: 0.95rem;
      padding: 10px 24px;
      border-radius: 99px;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      letter-spacing: 0.5px;
      opacity: 0.9;
    }
    
    :host-context(.child-theme) .nav-link { color: #334155; opacity: 1; }
    :host-context(.child-theme[data-theme='dark']) .nav-link { color: #e2e8f0; }

    .nav-link.active { 
      color: #fff; 
      background: var(--pri); 
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.5);
      opacity: 1;
      transform: translateY(-1px);
    }
    :host-context(.child-theme) .nav-link.active {
       background: linear-gradient(135deg, #FF3CAC, #784BA0);
       box-shadow: 0 4px 15px rgba(255, 60, 172, 0.5);
       color: #fff;
    }

    .nav-link:hover:not(.active) { 
      color: #fff; 
      background: rgba(255,255,255,0.2);
      opacity: 1;
    }
    :host-context(.child-theme) .nav-link:hover:not(.active) { 
      color: #0f172a; 
      background: rgba(0,0,0,0.08); 
    }
    :host-context(.child-theme[data-theme='dark']) .nav-link:hover:not(.active) { 
      color: #fff; 
      background: rgba(255,255,255,0.1); 
    }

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
      position: relative; /* For badge */
    }
    .nav-icon-btn:hover { background: rgba(255,255,255,0.25); color: #fff; transform: translateY(-2px); border-color: rgba(255,255,255,0.3); box-shadow: 0 0 15px rgba(255,255,255,0.1); }
    
    :host-context(.child-theme) .nav-icon-btn { background: rgba(255,255,255,0.8); color: #334155; border: 2px solid #fbcfe8; }
    :host-context(.child-theme) .nav-icon-btn:hover { background: #fff; color: #db2777; border-color: #db2777; }
    
    :host-context(.child-theme[data-theme='dark']) .nav-icon-btn { 
      background: rgba(30, 41, 59, 0.8); 
      color: #e2e8f0; 
      border: 1px solid rgba(255, 255, 255, 0.1); 
    }
    :host-context(.child-theme[data-theme='dark']) .nav-icon-btn:hover { 
      background: rgba(255, 255, 255, 0.1); 
      color: #fff; 
      border-color: rgba(255, 255, 255, 0.2); 
    }

    .nav-icon-btn svg { width: 22px; height: 22px; stroke-width: 2.5; stroke: currentColor; fill:none; }

    .user-avatars { display: flex; align-items: center; padding: 4px; border-radius: 50%; border: 2px solid transparent; transition: .3s; cursor: pointer; }
    .user-avatars:hover { border-color: var(--pri); }
    .avatar { 
      width: 42px; height: 42px; 
      border-radius: 50%; 
      object-fit: cover;
      box-shadow: 0 4px 10px rgba(0,0,0,0.2);
    }

    /* DROPDOWNS */
    .nav-item-wrapper { position: relative; }
    .dropdown-menu {
      position: absolute;
      top: 60px; right: 0;
      width: 280px;
      background: var(--bg-card); /* Theme aware */
      border: 1px solid var(--bord);
      border-radius: 20px;
      padding: 10px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.4);
      backdrop-filter: blur(20px);
      z-index: 1100;
      animation: ddSlideIn 0.2s ease-out;
      overflow: hidden;
    }
    /* Light Theme Dropdown Bg */
    :host-context(.child-theme) .dropdown-menu,
    .cyber-shell[data-theme='light'] .dropdown-menu {
       background: rgba(255,255,255,0.95);
       border-color: rgba(0,0,0,0.1);
       box-shadow: 0 15px 50px rgba(0,0,0,0.1);
    }
    /* Child Theme Dark Mode Dropdown */
    :host-context(.child-theme[data-theme='dark']) .dropdown-menu {
       background: rgba(30, 41, 59, 0.95);
       border-color: rgba(255, 255, 255, 0.1);
       box-shadow: 0 15px 50px rgba(0,0,0,0.3);
    }
    /* Ensure text is readable in Child Theme Dark Mode Dropdown */
    :host-context(.child-theme[data-theme='dark']) .dd-header,
    :host-context(.child-theme[data-theme='dark']) .dd-item,
    :host-context(.child-theme[data-theme='dark']) .u-name {
       color: #e2e8f0;
    }
    :host-context(.child-theme[data-theme='dark']) .u-email { color: #94a3b8; }
    
    :host-context(.child-theme[data-theme='dark']) .dd-divider { background: rgba(255, 255, 255, 0.1); }
    :host-context(.child-theme[data-theme='dark']) .dd-header { border-bottom-color: rgba(255, 255, 255, 0.1); }

    @keyframes ddSlideIn {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .dd-header {
      padding: 10px 15px;
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 1px solid var(--bord);
      font-weight: 700; color: var(--txt);
    }
    .dd-action { background: none; border: none; font-size: 0.75rem; color: var(--pri); cursor: pointer; }
    
    .dd-list { max-height: 300px; overflow-y: auto; }
    .dd-item {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 15px;
      color: var(--txt);
      text-decoration: none;
      cursor: pointer;
      border-radius: 12px;
      transition: .2s;
      background: transparent;
      border: none;
      width: 100%;
      text-align: left;
      font-size: 0.95rem;
    }
    .dd-item svg {
      width: 18px; height: 18px;
      stroke: currentColor;
      stroke-width: 2;
      fill: none;
      flex-shrink: 0;
    }
    .dd-item:hover { background: rgba(255,255,255,0.05); }
    :host-context(.child-theme) .dd-item:hover { background: rgba(0,0,0,0.05); }
    :host-context(.child-theme[data-theme='dark']) .dd-item:hover { background: rgba(255,255,255,0.05); }

    .dd-user-info { padding: 15px; display: flex; flex-direction: column; }
    .u-name { font-weight: 700; font-size: 1rem; color: var(--txt); }
    .u-email { font-size: 0.8rem; color: var(--mut); }
    
    .dd-divider { height: 1px; background: var(--bord); margin: 5px 0; }
    
    .logout-red { color: #ef4444; }
    .logout-red:hover { background: rgba(239, 68, 68, 0.1); }

    /* Notifications Specific */
    .notif-menu { width: 320px; }
    .notif-item { position: relative; align-items: flex-start; padding-right: 30px; }
    .ni-icon { 
      min-width: 28px; width: 28px; height: 28px; 
      background: rgba(255,255,255,0.1); 
      border-radius: 50%; 
      display: grid; place-items: center; 
      color: var(--pri);
      flex-shrink: 0;
    }
    .ni-icon svg {
      width: 14px; height: 14px;
      stroke: currentColor;
      stroke-width: 2;
      fill: none;
    }
    .ni-icon.alert { color: #ef4444; background: rgba(239, 68, 68, 0.15); }
    .ni-icon.warning { color: #f59e0b; background: rgba(245, 158, 11, 0.15); }
    .ni-body { flex: 1; min-width: 0; }
    .ni-title { font-weight: 600; font-size: 0.85rem; margin-bottom: 2px; }
    .ni-msg { font-size: 0.75rem; color: var(--mut); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ni-time { font-size: 0.7rem; color: var(--mut); margin-top: 4px; opacity: 0.7; }
    
    .ni-dismiss {
      position: absolute; right: 10px; top: 10px;
      background: none; border: none;
      color: var(--mut);
      font-size: 1.2rem;
      cursor: pointer;
      opacity: 0.5;
    }
    .ni-dismiss:hover { opacity: 1; color: var(--txt); }

    .badge {
      position: absolute; top: -5px; right: -5px;
      background: #ef4444;
      color: white;
      font-size: 0.7rem;
      font-weight: 700;
      min-width: 18px; height: 18px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      border: 2px solid rgba(15, 23, 42, 0.8);
    }
    
    .empty-state { padding: 30px; text-align: center; color: var(--mut); font-size: 0.9rem; }

    ::-webkit-scrollbar { display:none; }  
  `]
})
export class NavbarComponent implements OnInit {
  @Input() activeLink: string = '';
  profilePicUrl: string = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2RiZTdlNyI+PHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyczQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxNy41MiAyIDEyIDJ6bTAgM2MzLjMxIDAgNiAyLjY5IDYgNnMtMi42OSA2LTYgNi02LTIuNjktNi02IDIuNjktNiA2LTZ6bTAgMTQuMmMtMi41IDAtNC43MS0xLjI4LTYtMy4yMi4wMy0xLjk5IDQtMy4wOCA2LTMuMDhzNS45NyAxLjA5IDYgMy4wOGMtMS4yOSAxLjk5MS0zLjUgMy4yMi02IDMuMjJ6Ii8+PC9zdmc+';

  currentUser: User | null = null;
  notifications: NotificationDto[] = [];
  showNotifications = false;
  showProfileMenu = false;

  readonly fallbackAvatar = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 viewBox%3D%220 0 24 24%22 fill%3D%22none%22 stroke%3D%22%2394a3b8%22 stroke-width%3D%222%22 stroke-linecap%3D%22round%22 stroke-linejoin%3D%22round%22%3E%3Cpath d%3D%22M20 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2%22%2F%3E%3Ccircle cx%3D%2212%22 cy%3D%227%22 r%3D%224%22%2F%3E%3C%2Fsvg%3E';

  navItems = [
    { label: 'Tour', route: '/tour', icon: 'home' },
    { label: 'Scenes', route: '/scenes', icon: 'layers' },
    { label: 'Rules', route: '/rules', icon: 'zap' },
    { label: 'Devices', route: '/devices', icon: 'cpu' },
    { label: 'Sub-Accounts', route: '/sub-accounts', icon: 'users' },
    { label: 'Security', route: '/security', icon: 'shield', adminOnly: true }
  ];

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private dashboardApi: DashboardApiService,
    private router: Router,
    private elementRef: ElementRef
  ) {
    this.authService.currentUser$.subscribe(u => {
      this.currentUser = u;
    });
  }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      if (user?.profilePictureUrl) {
        this.profilePicUrl = this.resolveUrl(user.profilePictureUrl);
      } else {
        this.profilePicUrl = this.fallbackAvatar;
      }
    });

    // Load Notifications
    this.loadNotifications();
  }

  loadNotifications() {
    this.dashboardApi.getNotifications().subscribe(n => {
      this.notifications = n;
      // Mock add logic: If simulating, we'd append them here.
      // For now, assuming backend 'getNotifications' is the source of truth.
    });
  }

  resolveUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const baseUrl = `http://localhost:5083${url}`;
    return `${baseUrl}?v=${new Date().getTime()}`;
  }

  get userRole(): string {
    const role = this.currentUser?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  get isAdmin(): boolean {
    return this.currentUser?.role === 'Admin';
  }

  get canViewRules(): boolean {
    const allowed = ['Admin', 'HomeOwner'];
    return this.currentUser?.role ? allowed.includes(this.currentUser.role) : false;
  }

  get canViewSecurity(): boolean {
    const allowed = ['Admin', 'HomeOwner'];
    return this.currentUser?.role ? allowed.includes(this.currentUser.role) : false;
  }

  get canViewDevices(): boolean {
    const allowed = ['Admin', 'HomeOwner'];
    return this.currentUser?.role ? allowed.includes(this.currentUser.role) : false;
  }

  get canViewSubAccounts(): boolean {
    const allowed = ['Admin', 'HomeOwner', 'Adult'];
    return this.currentUser?.role ? allowed.includes(this.currentUser.role) : false;
  }

  toggleNotifications(e: Event) {
    e.stopPropagation();
    this.showNotifications = !this.showNotifications;
    this.showProfileMenu = false;
  }

  toggleProfileMenu(e: Event) {
    e.stopPropagation();
    this.showProfileMenu = !this.showProfileMenu;
    this.showNotifications = false;
  }

  dismiss(id: string, e: Event) {
    e.stopPropagation();
    // Optimistic remove
    this.notifications = this.notifications.filter(n => n.id !== id);
    this.dashboardApi.dismissNotification(id).subscribe();
  }

  markAllRead() {
    this.notifications = [];
    // this.dashboardApi.markAllAsRead().subscribe(); // Implement if API exists
  }

  // Click Outside to close dropdowns
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.showNotifications = false;
      this.showProfileMenu = false;
    }
  }

  handleImageError(event: any) {
    event.target.src = this.fallbackAvatar;
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
