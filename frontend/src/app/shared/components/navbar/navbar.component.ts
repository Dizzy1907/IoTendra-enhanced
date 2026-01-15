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
    <nav class="premium-nav">
      <!-- LEFT: Logo & Dashboard Button -->
      <div class="nav-section left">
        <div class="brand-logo">
           <svg viewBox="0 0 24 24" class="logo-icon"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
           <span class="brand-name">IoTendra</span>
        </div>
        
        <a [routerLink]="['/' + userRole + '/home']" class="dashboard-btn" routerLinkActive="active">
           <svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
           Dashboard
        </a>
      </div>

      <!-- CENTER: Navigation Links -->
      <div class="nav-section center">
         <a class="nav-item" [routerLink]="['/' + userRole + '/scenes']" routerLinkActive="active">Scenes</a>
         <a class="nav-item" *ngIf="canViewDevices" [routerLink]="['/' + userRole + '/devices']" routerLinkActive="active">Devices</a>
         <a class="nav-item" *ngIf="canViewSecurity" [routerLink]="['/' + userRole + '/security']" routerLinkActive="active">Security</a>
         <a class="nav-item" *ngIf="canViewRules" [routerLink]="['/' + userRole + '/rules']" routerLinkActive="active">Rules</a>
         <a class="nav-item" [routerLink]="['/' + userRole + '/settings']" routerLinkActive="active">Settings</a>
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
            
            <!-- Mic (Placehoder or specific usage) -->
            <button class="icon-btn">
               <svg viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            </button>

            <!-- Theme Toggle -->
            <button class="icon-btn" (click)="themeService.toggleTheme()">
               <svg *ngIf="(themeService.theme$ | async) === 'dark'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
               <svg *ngIf="(themeService.theme$ | async) !== 'dark'" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            </button>
         </div>

         <!-- Profile -->
         <div class="profile-section" (click)="toggleProfileMenu($event)">
             <svg viewBox="0 0 24 24" class="profile-icon"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
         </div>

         <!-- DROPDOWNS (Kept from previous implementation but simplified style) -->
         <div class="dropdown-menu" *ngIf="showProfileMenu">
             <button class="dd-item" [routerLink]="['/' + userRole + '/profile']">Profile</button>
             <button class="dd-item" (click)="logout()">Logout</button>
         </div>
         
         <div class="dropdown-menu notif-menu" *ngIf="showNotifications">
             <div class="dd-header">Notifications <button (click)="markAllRead()">Clear</button></div>
             <div class="dd-item" *ngFor="let n of notifications">{{n.message}}</div>
             <div class="dd-item" *ngIf="notifications.length===0">No new notifications</div>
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
    .nav-section { display: flex; align-items: center; gap: 24px; }
    .nav-section.center { gap: 32px; }
    .nav-section.right { gap: 20px; font-size: 0.85rem; }

    /* BRAND */
    .brand-logo { 
      display: flex; align-items: center; gap: 8px; 
      color: #22d3ee; 
      font-weight: 700; font-size: 1.1rem; margin-right: 12px; 
      text-shadow: 0 0 15px rgba(34, 211, 238, 0.4);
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


    /* CENTER LINKS */
    .nav-item {
      color: #64748b;
      text-decoration: none;
      font-weight: 500;
      font-size: 0.9rem;
      transition: color 0.2s;
    }
    .nav-item:hover { 
      color: #fff; 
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

    .icon-group { display: flex; align-items: center; gap: 12px; border-right: 1px solid rgba(255,255,255,0.1); padding-right: 20px; margin-right: 0px; }
    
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

    .profile-icon {
      width: 24px; height: 24px;
      fill: none; stroke: #64748b; stroke-width: 2;
      cursor: pointer;
      transition: stroke 0.2s;
    }
    .profile-icon:hover { stroke: #fff; }

    /* DROPDOWNS */
    .dropdown-menu {
      position: absolute;
      top: 70px; right: 20px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 8px 0;
      min-width: 150px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .dd-item {
      display: block;
      width: 100%; text-align: left;
      padding: 8px 16px;
      background: none; border: none;
      color: #cbd5e1;
      cursor: pointer;
      font-size: 0.9rem;
    }
    .dd-item:hover { background: #334155; color: #fff; }
    .dd-header { padding: 8px 16px; font-weight: 700; border-bottom: 1px solid #334155; color: #fff; display: flex; justify-content: space-between; }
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

    /* Light Mode Navigation Pills - Liquid Artistry */
    :host-context([data-theme='light']) .nav-item { 
      color: #475569; 
      font-weight: 700;
      padding: 10px 24px;
      border-radius: 99px;
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      font-size: 0.88rem;
      letter-spacing: 0.3px;
    }
    :host-context([data-theme='light']) .nav-item:hover { 
      color: #0f172a; 
      background: rgba(255, 255, 255, 0.8);
      transform: translateY(-2px) scale(1.05);
      box-shadow: 0 6px 16px rgba(0,0,0,0.05);
    }
    :host-context([data-theme='light']) .nav-item.active { 
      color: #ffffff !important; 
      background: linear-gradient(135deg, #2563eb 0%, #4f46e5 50%, #7c3aed 100%);
      box-shadow: 0 10px 25px rgba(37, 99, 235, 0.45);
      transform: translateY(-3px) scale(1.05);
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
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
    :host-context([data-theme='light']) .profile-section {
       background: rgba(255, 255, 255, 0.6);
       padding: 8px;
       border-radius: 12px;
       transition: 0.3s;
       cursor: pointer;
    }
    :host-context([data-theme='light']) .profile-section:hover {
       background: #ffffff;
       transform: scale(1.05);
       box-shadow: 0 4px 12px rgba(0,0,0,0.05);
    }
    :host-context([data-theme='light']) .profile-icon { stroke: #0f172a; stroke-width: 2.8; }
  `]
})
export class NavbarComponent implements OnInit {
  @Input() activeLink: string = '';
  currentUser: User | null = null;
  notifications: NotificationDto[] = [];
  showNotifications = false;
  showProfileMenu = false;
  currentDate = new Date();

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private dashboardApi: DashboardApiService,
    private router: Router,
    private elementRef: ElementRef
  ) {
    // Update time every minute
    setInterval(() => this.currentDate = new Date(), 60000);
  }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(u => this.currentUser = u);
    this.dashboardApi.getNotifications().subscribe(n => this.notifications = n);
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
    this.notifications = [];
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.showNotifications = false;
      this.showProfileMenu = false;
    }
  }
}
