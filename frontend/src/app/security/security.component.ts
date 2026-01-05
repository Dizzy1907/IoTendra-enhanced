import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { NavbarComponent } from '../shared/components/navbar/navbar.component';
import { RoleManagementComponent } from '../role-management/role-management.component';
import { RoleService } from '../services/role.service';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent, RoleManagementComponent],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <!-- SHARED NAVBAR -->
      <app-navbar activeLink="Security"></app-navbar>

      <div class="page-content">
        <header class="page-header">
          <h1>Security Dashboard</h1>
          <div class="tabs">
            <button [class.active]="activeTab === 'logs'" (click)="activeTab = 'logs'">Activity Logs</button>
            <button [class.active]="activeTab === 'users'" (click)="activeTab = 'users'">User Management</button>
          </div>
        </header>

        <!-- ACTIVITY LOGS PANEL -->
        <section *ngIf="activeTab === 'logs'" class="panel">
           <div class="panel-header">
             <h2>Login/Logout Activity</h2>
             <button class="refresh-btn" (click)="loadLogs()">
               <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"></path><path d="M1 20v-6h6"></path><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
               Refresh
             </button>
           </div>

           <div class="table-wrapper">
             <table>
               <thead>
                 <tr>
                   <th>Timestamp</th>
                   <th>User</th>
                   <th>Event</th>
                   <th>Actor</th>
                   <th>Details</th>
                 </tr>
               </thead>
               <tbody>
                 <tr *ngFor="let log of logs">
                   <td>{{ log.timestamp | date:'short' }}</td>
                   <td class="high">{{ log.username }}</td>
                   <td>
                     <span class="badge" [class.success]="log.eventType?.includes('SUCCESS') || log.eventType === 'LOGIN'" 
                                        [class.error]="log.eventType?.includes('FAIL')">
                       {{ log.eventType || 'Unknown' }}
                     </span>
                   </td>
                   <td>{{ log.actorUsername || '-' }}</td>
                   <td class="details">{{ log.details || '-' }}</td>
                 </tr>
               </tbody>
             </table>
           </div>
        </section>

        <!-- USER MANAGEMENT PANEL -->
        <section *ngIf="activeTab === 'users'" class="security-grid">
           <!-- LEFT: USER MANAGEMENT -->
           <div class="panel users-col">
              <div class="panel-header">
                <h2>User Management</h2>
                <div class="actions">
                  <input type="text" placeholder="New Username" [(ngModel)]="newUsername" />
                  <input type="email" placeholder="New Email" [(ngModel)]="newEmail" />
                  <select [(ngModel)]="newRole">
                      <option value="" disabled>-- Select Role --</option>
                      <option *ngFor="let r of availableRoles" [value]="r.id">{{ r.name }}</option>
                  </select>
                  <button class="create-btn" (click)="createUser()">Create User</button>
                </div>
              </div>

              <div class="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Username</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Last Login</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let u of users">
                      <td>{{ u.userName }}</td>
                      <td>{{ u.email }}</td>
                      <td>
                        <span class="role-badge" [class.admin]="u.role === 'Admin'">{{ u.role }}</span>
                      </td>
                      <td>
                        <span [style.color]="u.isActive ? '#4ade80' : '#f43f5e'">
                            {{ u.isActive ? 'Active' : 'Disabled' }}
                        </span>
                      </td>
                      <td>{{ u.lastLoginAt ? (u.lastLoginAt | date:'short') : 'Never' }}</td>
                      <td class="actions-cell">

                        <button *ngIf="!u.role?.includes('Admin')" class="delete-btn" (click)="deleteUser(u)">
                            Delete
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
           </div>
           
           <!-- RIGHT: ROLE MANAGEMENT EMBEDDED -->
           <div class="roles-col">
               <app-role-management [embedded]="true"></app-role-management>
           </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    /* MATCHING HOME THEME */
    :host { display: block; font-family: 'Outfit', sans-serif; min-height: 100vh; }
    .cyber-shell { min-height: 100vh; color: var(--txt); display: flex; flex-direction: column; }
    
    /* NAV */
    .cyber-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; padding: 20px 40px; }
    .nav-left { display: flex; align-items: center; gap: 20px; }
    .nav-links-row { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display:grid; place-items:center; }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill:none; stroke-width: 2; }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }

    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); }

    /* LAYOUT */
    .page-content { padding: 20px; max-width: 98%; margin: 0 auto; width: 100%; box-sizing: border-box; }
    
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--bord); padding-bottom: 20px; }
    h1 { color: var(--txt); margin: 0; font-weight: 300; font-size: 2rem; }
    
    .tabs { display: flex; gap: 10px; }
    .tabs button {
       background: transparent; border: 1px solid var(--bord); color: var(--mut); padding: 10px 20px; cursor: pointer; border-radius: 6px; transition: .2s;
    }
    .tabs button.active { background: var(--pri); color: #000; font-weight: bold; border-color: var(--pri); }
    
    .security-grid { display: grid; grid-template-columns: 65fr 35fr; gap: 20px; align-items: start; }
    
    /* Make roles list a grid inside the right panel */
    .roles-list { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .role-card { margin-bottom: 0 !important; }
    @media(max-width: 1200px) { .security-grid { grid-template-columns: 1fr; } }
    
    .panel { background: var(--bg-card); border-radius: 12px; padding: 20px; box-shadow: 0 4px 15px rgba(0,0,0,0.3); border: 1px solid var(--bord); backdrop-filter: blur(12px); }
    .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    h2 { color: var(--txt); font-size: 1.2rem; margin: 0; }
    
    .table-wrapper { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    th { padding: 15px; background: rgba(0,0,0,0.2); color: var(--mut); font-weight: 600; border-bottom: 1px solid var(--bord); }
    td { padding: 15px; border-bottom: 1px solid var(--bord); color: var(--txt); }
    
    .badge { padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; background: var(--mut); }
    .badge.success { background: #059669; color: #fff; }
    .badge.error { background: #e11d48; color: #fff; }
    
    .high { color: var(--pri); font-weight: bold; }
    .details { font-family: monospace; font-size: 0.9rem; color: var(--mut); }
    
    .actions { display: flex; gap: 10px; }
    input, select { padding: 8px; background: rgba(0,0,0,0.3); border: 1px solid var(--bord); color: var(--txt); border-radius: 4px; }
    .create-btn { background: var(--pri); color: #000; padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; }
    
    .role-badge { font-size: 0.8rem; padding: 2px 6px; border: 1px solid var(--mut); border-radius: 4px; color: var(--mut); }
    .role-badge.admin { border-color: var(--sec); color: var(--sec); }
    
    .actions-cell button { background: rgba(255,255,255,0.1); color: var(--txt); border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; margin-right: 5px; }
    .actions-cell button:hover { background: rgba(255,255,255,0.2); }
    .actions-cell .delete-btn { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .actions-cell .delete-btn:hover { background: rgba(239, 68, 68, 0.4); }
    .actions-cell .delete-btn:hover { background: rgba(239, 68, 68, 0.4); }

    .refresh-btn { 
      display: flex; align-items: center; gap: 8px; 
      background: transparent; color: var(--mut); 
      border: 1px solid var(--bord); padding: 6px 14px; 
      border-radius: 8px; cursor: pointer; transition: .2s; font-size: 0.9rem; font-weight: 500;
    }
    .refresh-btn:hover { color: var(--pri); border-color: var(--pri); background: rgba(59, 130, 246, 0.05); }
    .refresh-btn svg { transition: .4s; }
    .refresh-btn:hover svg { transform: rotate(180deg); }
  `]
})
export class SecurityComponent implements OnInit {
  activeTab: 'logs' | 'users' = 'logs';
  logs: any[] = [];
  users: any[] = [];
  availableRoles: any[] = []; // Dynamic roles

  // Create User Form
  newUsername = '';
  newEmail = '';
  newRole = ''; // Stores Role ID (Guid)

  private apiUrl = 'http://localhost:5083/api/Security';

  constructor(
    private http: HttpClient,
    public themeService: ThemeService,
    public authService: AuthService,
    private roleService: RoleService
  ) { }

  ngOnInit() {
    this.loadLogs();
    this.loadUsers();
    this.loadRoles();
  }

  loadRoles() {
    this.roleService.getRoles().subscribe(roles => {
      this.availableRoles = roles;
      if (roles.length > 0) this.newRole = roles[0].id; // Default select ID
    });
  }

  loadLogs() {
    this.http.get<any[]>(`${this.apiUrl}/logs`).subscribe(data => this.logs = data);
  }

  loadUsers() {
    this.http.get<any[]>(`${this.apiUrl}/users`).subscribe(data => this.users = data);
  }

  createUser() {
    if (!this.newUsername) {
      alert('Please enter a username');
      return;
    }
    if (!this.newEmail) {
      alert('Please enter an email');
      return;
    }
    if (!this.newRole) {
      alert('Please select a role');
      return;
    }
    this.http.post(`${this.apiUrl}/user`, {
      userName: this.newUsername,
      email: this.newEmail,
      roleId: this.newRole // Changed from 'role' to 'roleId' to match backend
    }).subscribe({
      next: () => {
        alert('User Created!');
        this.loadUsers();
        this.newUsername = '';
        this.newEmail = '';
      },
      error: (err) => {
        console.error(err);
        alert('Failed to create user: ' + (err?.error?.message || err.message));
      }
    });
  }

  toggleStatus(user: any) {
    if (!confirm(`Are you sure you want to ${user.isActive ? 'disable' : 'enable'} ${user.userName}?`)) return;

    this.http.post(`${this.apiUrl}/user/${user.id}/status`, { isActive: !user.isActive }).subscribe(() => {
      this.loadUsers();
    });
  }

  deleteUser(user: any) {
    if (!confirm(`Are you sure you want to permanently delete user "${user.userName}"? This action cannot be undone.`)) return;

    this.http.delete(`${this.apiUrl}/user/${user.id}`).subscribe({
      next: () => {
        alert('User deleted successfully.');
        this.loadUsers();
      },
      error: (err) => {
        console.error(err);
        alert('Failed to delete user: ' + (err?.error?.message || err.message));
      }
    });
  }
}
