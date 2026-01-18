import { Component, Input, EventEmitter, Output, OnInit, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService, User } from '../../../services/auth.service';
import { ThemeService } from '../../../services/theme.service';
import { DashboardApiService, NotificationDto } from '../../../services/dashboard-api.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="premium-nav">
      <!-- LEFT: Logo + Navigation Links -->
      <div class="nav-section left">
        <a [routerLink]="['/' + userRole + '/home']" class="brand-logo">
           <svg viewBox="0 0 24 24" class="logo-icon"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
           <span class="brand-name">IoTendra</span>
        </a>

        <a class="nav-item" [routerLink]="['/' + userRole + '/tour']" routerLinkActive="active">Tour</a>
        <a class="nav-item" [routerLink]="['/' + userRole + '/scenes']" routerLinkActive="active">Scenes</a>
        <a class="nav-item" *ngIf="canViewDevices" [routerLink]="['/' + userRole + '/devices']" routerLinkActive="active">Devices</a>
        <a class="nav-item" *ngIf="canViewSecurity" [routerLink]="['/' + userRole + '/security']" routerLinkActive="active">Users</a>
        <a class="nav-item" *ngIf="canViewSecurity" [routerLink]="['/' + userRole + '/logs']" routerLinkActive="active">Logs</a>
        <a class="nav-item" *ngIf="canViewRules" [routerLink]="['/' + userRole + '/rules']" routerLinkActive="active">Rules</a>
      </div>

      <!-- RIGHT: System Info & Profile -->
      <div class="nav-section right">
         <div class="date-display">{{ currentDate | date:'EEEE, MMMM d, y • h:mm a' }}</div>

         <div class="icon-group">
            <!-- Bells/Notifications -->
            <button class="icon-btn" (click)="toggleNotifications($event)">
               <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
               <span class="dot" *ngIf="notifications.length > 0"></span>
            </button>

            <!-- Theme Toggle -->
            <button class="icon-btn" (click)="themeService.toggleTheme()">
               <svg *ngIf="(themeService.theme$ | async) === 'dark'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
               <svg *ngIf="(themeService.theme$ | async) !== 'dark'" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            </button>
         </div>

         <!-- Profile -->
         <div class="profile-section" (click)="toggleProfileMenu($event)">
             <img [src]="profilePicUrl" (error)="handleImageError($event)" class="profile-avatar" alt="Profile">
         </div>

         <!-- DROPDOWNS -->
         <div class="dropdown-menu" *ngIf="showProfileMenu">
             <button class="dd-item" [routerLink]="['/' + userRole + '/profile']" (click)="showProfileMenu = false">
                <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Profile
             </button>
             <button class="dd-item logout-btn" (click)="logout()">
                <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                Logout
             </button>
         </div>

         <div class="dropdown-menu notif-menu" *ngIf="showNotifications">
             <div class="dd-header">
                <span>Notifications</span>
                <button class="clear-btn" (click)="markAllRead()">Clear</button>
             </div>
             <div class="notif-item" *ngFor="let n of notifications" [class.alert]="n.type === 'alert'" [class.warning]="n.type === 'warning'">
                <div class="notif-icon" [class.alert]="n.type === 'alert'" [class.warning]="n.type === 'warning'">
                   <svg *ngIf="n.type === 'alert'" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                   <svg *ngIf="n.type === 'warning'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                   <svg *ngIf="n.type === 'info'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                </div>
                <div class="notif-content">
                   <div class="notif-title">{{n.title}}</div>
                   <div class="notif-message">{{n.message}}</div>
                   <div class="notif-time">{{n.time}}</div>
                </div>
                <button class="notif-close" (click)="dismissNotification(n.id, $event)" title="Dismiss">
                   <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
             </div>
             <div class="dd-item empty-state" *ngIf="notifications.length===0">No new notifications</div>
         </div>
      </div>
    </nav>
  `,
  styles: [`
    :host {
      position: fixed;
      top: 0; left: 0; right: 0;
      z-index: 1000;
    }

    .premium-nav {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(15, 23, 42, 0.7); /* Glassmorphic dark blue */
      height: 64px;
      padding: 0 24px;
      border-bottom: 1px solid rgba(34, 211, 238, 0.15); /* Subtle cyan tint */
      color: #94a3b8;
      font-family: 'Inter', sans-serif;
      transition: all 0.3s ease;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
    }

    /* SECTIONS */
    .nav-section { display: flex; align-items: center; gap: 16px; }
    .nav-section.left { flex: 1; }
    .nav-section.right { gap: 20px; font-size: 0.85rem; }

    /* BRAND */
    .brand-logo {
      display: flex; align-items: center; gap: 8px;
      color: #22d3ee;
      font-weight: 700; font-size: 1.1rem; margin-right: 24px;
      text-shadow: 0 0 15px rgba(34, 211, 238, 0.4);
      text-decoration: none;
      cursor: pointer;
      transition: all 0.3s ease;
    }
    .brand-logo:hover {
      color: #67e8f9;
      transform: scale(1.05);
    }
    .logo-icon {
      width: 24px; height: 24px;
      stroke: #22d3ee; fill: none; stroke-width: 2;
      filter: drop-shadow(0 0 5px rgba(34, 211, 238, 0.5));
    }

    /* DASHBOARD BUTTON */
    .dashboard-btn {
      display: flex; align-items: center; gap: 8px;
      background: rgba(30, 41, 59, 0.4);
      color: #e2e8f0;
      padding: 8px 16px;
      border-radius: 8px;
      text-decoration: none;
      font-weight: 500;
      font-size: 0.9rem;
      transition: all 0.2s;
      border: 1px solid rgba(255,255,255,0.05);
    }
    .dashboard-btn:hover, .dashboard-btn.active {
      background: rgba(34, 211, 238, 0.1); 
      border-color: rgba(34, 211, 238, 0.3); 
      color: #22d3ee;
    }
    .dashboard-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; }


    /* NAV LINKS */
    .nav-item {
      color: #94a3b8;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.95rem;
      transition: color 0.2s;
    }
    .nav-item:hover {
      color: #e2e8f0;
      text-shadow: 0 0 8px rgba(255,255,255,0.3);
    }
    .nav-item.active {
      color: #22d3ee;
      font-weight: 700;
      text-shadow: 0 0 12px rgba(34, 211, 238, 0.3);
    }

    /* RIGHT SIDE */
    .date-display { 
      color: #64748b; 
      margin-right: 10px; 
      display: none; 
    }
    @media (min-width: 1200px) { .date-display { display: block; } }

    .icon-group { display: flex; align-items: center; gap: 12px; padding-right: 12px; }
    
    .icon-btn {
      background: none; border: none;
      color: #64748b;
      cursor: pointer;
      padding: 4px;
      position: relative;
      display: flex;
    }
    .icon-btn:hover { color: #e2e8f0; }
    .icon-btn svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; }
    
    .dot {
      position: absolute; top: 2px; right: 2px;
      width: 8px; height: 8px;
      background: #ef4444; border-radius: 50%;
      border: 1px solid #0f172a;
    }

    .profile-avatar {
      width: 36px; height: 36px;
      border-radius: 50%;
      object-fit: cover;
      cursor: pointer;
      border: 2px solid rgba(255, 255, 255, 0.2);
      transition: all 0.3s ease;
    }
    .profile-avatar:hover {
      border-color: #22d3ee;
      box-shadow: 0 0 12px rgba(34, 211, 238, 0.4);
      transform: scale(1.1);
    }

    /* DROPDOWNS */
    .dropdown-menu {
      position: absolute;
      top: 70px; right: 20px;
      background: rgba(30, 41, 59, 0.98);
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 8px 0;
      min-width: 180px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.5);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .dd-item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      text-align: left;
      padding: 10px 16px;
      background: none;
      border: none;
      color: #cbd5e1;
      cursor: pointer;
      font-size: 0.9rem;
      transition: all 0.2s ease;
    }
    .dd-item svg {
      width: 18px;
      height: 18px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
    }
    .dd-item:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }
    .dd-item.logout-btn {
      color: #f87171;
    }
    .dd-item.logout-btn:hover {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }
    .dd-header {
      padding: 12px 16px;
      font-weight: 700;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      color: #fff;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .clear-btn {
      background: none;
      border: none;
      color: #22d3ee;
      font-size: 0.85rem;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
      transition: all 0.2s ease;
    }
    .clear-btn:hover {
      background: rgba(34, 211, 238, 0.1);
      color: #67e8f9;
    }
    .empty-state {
      opacity: 0.5;
      text-align: center;
    }
    .notif-menu {
      min-width: 320px;
      max-width: 380px;
      max-height: 480px;
      overflow-y: auto;
    }
    .notif-item {
      display: flex;
      gap: 12px;
      padding: 12px 16px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      transition: all 0.2s;
      cursor: pointer;
    }
    .notif-item:hover {
      background: rgba(255,255,255,0.05);
    }
    .notif-item.alert {
      background: rgba(239, 68, 68, 0.05);
      border-left: 3px solid #ef4444;
    }
    .notif-item.warning {
      background: rgba(251, 191, 36, 0.05);
      border-left: 3px solid #fbbf24;
    }
    .notif-icon {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(59, 130, 246, 0.1);
      flex-shrink: 0;
    }
    .notif-icon svg {
      width: 20px;
      height: 20px;
      stroke: #3b82f6;
      fill: none;
      stroke-width: 2;
    }
    .notif-icon.alert {
      background: rgba(239, 68, 68, 0.15);
    }
    .notif-icon.alert svg {
      stroke: #ef4444;
      fill: #ef4444;
    }
    .notif-icon.warning {
      background: rgba(251, 191, 36, 0.15);
    }
    .notif-icon.warning svg {
      stroke: #fbbf24;
      fill: #fbbf24;
    }
    .notif-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .notif-title {
      font-weight: 600;
      font-size: 0.9rem;
      color: #e2e8f0;
    }
    .notif-message {
      font-size: 0.85rem;
      color: #94a3b8;
      line-height: 1.4;
    }
    .notif-time {
      font-size: 0.75rem;
      color: #64748b;
      margin-top: 2px;
    }
    .notif-close {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .notif-close:hover {
      background: rgba(239,68,68,0.2);
      border-color: #ef4444;
    }
    .notif-close svg {
      width: 14px;
      height: 14px;
      stroke: #94a3b8;
      fill: none;
      stroke-width: 2;
    }
    .notif-close:hover svg {
      stroke: #ef4444;
    }
    /* Light Mode Override - Highly Distinct & Unique Artistic Style */
    :host-context([data-theme='light']) .premium-nav,
    :host-context(.cyber-shell[data-theme='light']) .premium-nav {
      background: rgba(255, 255, 255, 0.4); 
      border-bottom: 2px solid rgba(255, 255, 255, 0.8);
      box-shadow: 
        0 8px 32px rgba(37, 99, 235, 0.08),
        inset 0 1px 1px rgba(255, 255, 255, 0.8);
      color: #0f172a;
      backdrop-filter: blur(40px) saturate(210%);
      -webkit-backdrop-filter: blur(40px) saturate(210%);
    }

    /* Light Mode Brand Artistry */
    :host-context([data-theme='light']) .brand-logo { 
      color: #0f172a; 
      text-shadow: 0 2px 10px rgba(37, 99, 235, 0.15);
      font-weight: 850;
      letter-spacing: -0.8px;
    }
    :host-context([data-theme='light']) .logo-icon { 
      stroke: #2563eb; 
      filter: drop-shadow(0 0 10px rgba(37, 99, 235, 0.5)); 
      stroke-width: 2.5;
    }

    /* Light Mode Dashboard Btn - Refined Float */
    :host-context([data-theme='light']) .dashboard-btn {
      background: rgba(255, 255, 255, 0.7);
      color: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      font-weight: 700;
      letter-spacing: 0.4px;
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    :host-context([data-theme='light']) .dashboard-btn:hover {
      background: #ffffff;
      color: #2563eb;
      transform: translateY(-3px) scale(1.02);
      box-shadow: 0 12px 24px rgba(37, 99, 235, 0.15);
    }
    :host-context([data-theme='light']) .dashboard-btn.active {
      background: linear-gradient(135deg, #2563eb 0%, #4f46e5 50%, #7c3aed 100%);
      color: #ffffff;
      border: none;
      box-shadow: 0 8px 25px rgba(37, 99, 235, 0.4);
    }

    /* Light Mode Navigation - Match Dark Theme Layout */
    :host-context([data-theme='light']) .nav-item {
      color: #64748b;
      font-weight: 600;
      font-size: 0.95rem;
    }
    :host-context([data-theme='light']) .nav-item:hover {
      color: #1e293b;
      text-shadow: 0 0 8px rgba(37, 99, 235, 0.3);
    }
    :host-context([data-theme='light']) .nav-item.active {
      color: #2563eb;
      font-weight: 700;
      text-shadow: 0 0 12px rgba(37, 99, 235, 0.3);
    }
    
    /* Light Mode System Info & Icons */
    :host-context([data-theme='light']) .date-display { 
      color: #1e293b; 
      font-weight: 700; 
      background: rgba(255, 255, 255, 0.5);
      padding: 6px 12px;
      border-radius: 8px;
    }
    :host-context([data-theme='light']) .show-notifications .icon-btn,
    :host-context([data-theme='light']) .icon-btn:hover { 
      color: #2563eb; 
      background: #ffffff; 
      box-shadow: 0 6px 18px rgba(0,0,0,0.06);
      transform: scale(1.1);
    }
    :host-context([data-theme='light']) .profile-avatar {
       border-color: rgba(37, 99, 235, 0.3);
    }
    :host-context([data-theme='light']) .profile-avatar:hover {
       border-color: #2563eb;
       box-shadow: 0 0 12px rgba(37, 99, 235, 0.4);
    }

    /* Light Theme Dropdowns */
    :host-context([data-theme='light']) .dropdown-menu {
       background: rgba(255, 255, 255, 0.98);
       border: 1px solid rgba(0, 0, 0, 0.1);
       box-shadow: 0 10px 40px rgba(0,0,0,0.15);
    }
    :host-context([data-theme='light']) .dd-item {
       color: #334155;
    }
    :host-context([data-theme='light']) .dd-item:hover {
       background: rgba(37, 99, 235, 0.08);
       color: #0f172a;
    }
    :host-context([data-theme='light']) .dd-item.logout-btn {
       color: #dc2626;
    }
    :host-context([data-theme='light']) .dd-item.logout-btn:hover {
       background: rgba(220, 38, 38, 0.08);
       color: #b91c1c;
    }
    :host-context([data-theme='light']) .dd-header {
       color: #0f172a;
       border-bottom-color: rgba(0, 0, 0, 0.1);
    }
    :host-context([data-theme='light']) .clear-btn {
       color: #2563eb;
    }
    :host-context([data-theme='light']) .clear-btn:hover {
       background: rgba(37, 99, 235, 0.1);
       color: #1d4ed8;
    }
  `]
})
export class NavbarComponent implements OnInit {
  @Input() activeLink: string = '';
  currentUser: User | null = null;
  notifications: NotificationDto[] = [];
  showNotifications = false;
  showProfileMenu = false;
  currentDate = new Date();
  profilePicUrl: string = '';

  readonly fallbackAvatar = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 viewBox%3D%220 0 24 24%22 fill%3D%22none%22 stroke%3D%22%2394a3b8%22 stroke-width%3D%222%22 stroke-linecap%3D%22round%22 stroke-linejoin%3D%22round%22%3E%3Cpath d%3D%22M20 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2%22%2F%3E%3Ccircle cx%3D%2212%22 cy%3D%227%22 r%3D%224%22%2F%3E%3C%2Fsvg%3E';

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private dashboardApi: DashboardApiService,
    private router: Router,
    private elementRef: ElementRef,
    private http: HttpClient
  ) {
    // Update time every minute
    setInterval(() => this.currentDate = new Date(), 60000);
  }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(u => {
      this.currentUser = u;
      if (u?.profilePictureUrl) {
        this.profilePicUrl = this.resolveUrl(u.profilePictureUrl);
      } else {
        this.profilePicUrl = this.fallbackAvatar;
      }
    });
    this.dashboardApi.getNotifications().subscribe(n => this.notifications = n);
  }

  resolveUrl(url: string): string {
    if (!url) return this.fallbackAvatar;
    if (url.startsWith('http')) return url;
    const baseUrl = `http://localhost:5083${url}`;
    // Use a simpler cache buster or none if not needed, but keep it consistent
    return `${baseUrl}?v=${this.currentDate.getTime()}`;
  }

  handleImageError(event: any) {
    event.target.src = this.fallbackAvatar;
  }

  get userRole(): string {
    const role = this.currentUser?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  get canViewRules(): boolean { return this.checkRole(['Admin', 'HomeOwner']); }
  get canViewSecurity(): boolean { return this.checkRole(['Admin', 'HomeOwner']); }
  get canViewDevices(): boolean { return this.checkRole(['Admin', 'HomeOwner']); }

  private checkRole(allowed: string[]): boolean {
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

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  markAllRead() {
    this.http.post(`http://localhost:5083/api/Notification/clear-all`, {}).subscribe(() => {
      this.notifications = [];
      this.dashboardApi.refreshNotifications();
    });
  }

  dismissNotification(id: string, event: Event) {
    event.stopPropagation();
    this.http.post(`http://localhost:5083/api/Notification/mark-read`, JSON.stringify(id), {
      headers: { 'Content-Type': 'application/json' }
    }).subscribe(() => {
      this.notifications = this.notifications.filter(n => n.id !== id);
      this.dashboardApi.refreshNotifications();
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.showNotifications = false;
      this.showProfileMenu = false;
    }
  }
}
