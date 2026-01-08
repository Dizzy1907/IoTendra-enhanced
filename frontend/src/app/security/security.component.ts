import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';

import { RoleManagementComponent } from '../role-management/role-management.component';
import { RoleService } from '../services/role.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { AuditLogService } from '../services/audit-log.service';


@Component({
  selector: 'app-security',
  standalone: true,
  imports: [CommonModule, FormsModule, RoleManagementComponent],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <!-- SHARED NAVBAR REMOVED -->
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
                  <select [(ngModel)]="newRole" (change)="onNewRoleChange()">
                      <option value="" disabled>-- Select Role --</option>
                      <option *ngFor="let r of availableRoles" [value]="r.id">{{ r.name }}</option>
                  </select>
                  
                  <div *ngIf="isChildRole" class="room-multiselect">
                    <label class="section-label">Allowed Rooms (Restrict Access)</label>
                    <div class="checkbox-grid">
                      <div class="checkbox-item" *ngFor="let room of rooms" 
                           [class.selected]="newAllowedRooms.includes(room.id)" 
                           (click)="toggleRoomAccess(room.id)">
                        <div class="cb-box">
                           <svg *ngIf="newAllowedRooms.includes(room.id)" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                        </div>
                        <span>{{ room.name }}</span>
                      </div>
                    </div>
                  </div>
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
                      <td class="high">{{ u.userName }}</td>
                      <td>{{ u.email }}</td>
                      <td>
                        <span class="user-role-badge" [ngClass]="u.role.toLowerCase()">{{u.role}}</span>
                        <button *ngIf="u.role === 'Child'" class="action-btn small" (click)="viewChildStats(u)" title="View Child Stats">📊</button>
                      </td>
                      <td>
                         <span class="badge" [class.success]="u.isActive" [class.error]="!u.isActive">{{ u.state }}</span>
                      </td>
                      <td class="dim">{{ u.lastLoginAt | date:'short' }}</td>
                      <td>
                        <div style="display: flex; gap: 6px;" *ngIf="u.role !== 'Admin'">
                          <button class="edit-icon-btn" (click)="openEditUser(u)" title="Edit User">
                            <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button class="delete-icon-btn" (click)="deleteUser(u)" title="Delete User">
                            <svg viewBox="0 0 24 24"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                          </button>
                        </div>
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
        <!-- CHILD STATS MODAL -->
        <div class="modal-backdrop" *ngIf="viewingChildStats">
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h2>📊 {{ viewingChildStats.user.userName }}'s Progress</h2>
                    <button class="close-btn" (click)="closeStats()">×</button>
                </div>
                
                <!-- Stats Grid -->
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-bottom:20px;">
                     <div style="background:#fef3c7; color:#d97706; padding:15px; border-radius:12px; text-align:center;">
                        <div style="font-size:2rem;">🌟 {{ viewingChildStats.stats.stars }}</div>
                        <div style="font-weight:bold;">Total Stars</div>
                        <button (click)="giveStar()" style="margin-top:10px; background:#f59e0b; color:white; border:none; padding:5px 12px; border-radius:99px; cursor:pointer; font-weight:bold;">+ Give Star</button>
                     </div>
                     <div style="background:#e0e7ff; color:#4f46e5; padding:15px; border-radius:12px; text-align:center;">
                        <div style="font-size:2rem;">📚 {{ viewingChildStats.stats.studyTime }}m</div>
                        <div style="font-weight:bold;">Study Time</div>
                     </div>
                </div>
                
                <h3 style="margin-bottom:10px; color:var(--pri);">Missions & Approvals</h3>
                <div style="background:rgba(0,0,0,0.03); border-radius:12px; padding:10px; max-height:200px; overflow-y:auto;">
                   <div *ngFor="let t of viewingChildStats.stats.tasks" style="padding:10px; border-bottom:1px solid rgba(0,0,0,0.05); display:flex; align-items:center; justify-content:space-between; gap:10px;">
                      <div style="display:flex; flex-direction:column;">
                          <span [style.opacity]="t.status==='approved' ? 0.5 : 1" 
                                [style.text-decoration]="t.status==='approved' ? 'line-through' : 'none'" 
                                style="color:var(--txt); font-weight:500;">
                                {{ t.text }} <small style="color:#94a3b8">({{t.duration}}m)</small>
                          </span>
                          <span style="font-size:0.8rem;" 
                                [style.color]="t.status==='pending' ? '#d97706' : (t.status==='approved' ? '#10b981' : '#94a3b8')">
                                {{ t.status | uppercase }}
                          </span>
                      </div>
                      
                      <!-- ACTIONS -->
                      <div *ngIf="t.status === 'pending'" style="display:flex; gap:5px;">
                          <button (click)="approveTask(t)" style="background:#10b981; color:white; border:none; border-radius:4px; padding:5px 10px; cursor:pointer;" title="Approve & Give Star">✅</button>
                          <button (click)="rejectTask(t)" style="background:#ef4444; color:white; border:none; border-radius:4px; padding:5px 10px; cursor:pointer;" title="Reject">❌</button>
                      </div>
                      <div *ngIf="t.status === 'approved'" style="color:#10b981;">⭐️ Awarded</div>
                   </div>
                   <div *ngIf="!viewingChildStats.stats.tasks?.length" style="color:#94a3b8; text-align:center; padding:10px;">No missions recorded.</div>
                </div>
                
                <div class="modal-footer" style="margin-top:20px; display:flex; justify-content:flex-end;">
                    <button class="btn-cancel" (click)="closeStats()" style="padding:8px 20px; background:#f1f5f9; border:none; border-radius:8px; cursor:pointer;">Close</button>
                </div>
            </div>
        </div>
        <!-- EDIT USER MODAL -->
        <div class="modal-backdrop" *ngIf="editingUser">
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h2>✏️ Edit {{ editingUser.userName }}</h2>
                    <button class="close-btn" (click)="closeEditUser()">×</button>
                </div>
                
                <!-- Role Selection -->
                <div style="margin-bottom: 20px;">
                    <label class="section-label">User Role</label>
                    <select [(ngModel)]="editUserForm.roleId" style="width:100%; padding:10px; background:rgba(0,0,0,0.3); border:1px solid var(--bord); color:var(--txt); border-radius:6px;">
                        <option *ngFor="let r of availableRoles" [value]="r.id">{{ r.name }}</option>
                    </select>
                </div>
                
                <!-- Room Access (shown for Child role) -->
                <div *ngIf="isEditUserChildRole" style="margin-bottom: 20px;">
                    <label class="section-label">Allowed Rooms (Restrict Access)</label>
                    <div class="checkbox-grid">
                      <div class="checkbox-item" *ngFor="let room of rooms" 
                           [class.selected]="editUserForm.allowedRoomIds.includes(room.id)" 
                           (click)="toggleEditUserRoomAccess(room.id)">
                        <div class="cb-box">
                           <svg *ngIf="editUserForm.allowedRoomIds.includes(room.id)" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                        </div>
                        <span>{{ room.name }}</span>
                      </div>
                    </div>
                </div>
                
                <div class="modal-footer" style="margin-top:20px; display:flex; justify-content:flex-end; gap:10px;">
                    <button class="btn-cancel" (click)="closeEditUser()" style="padding:8px 20px; background:#f1f5f9; border:none; border-radius:8px; cursor:pointer; color:#333;">Cancel</button>
                    <button class="create-btn" (click)="saveEditUser()" style="padding:8px 20px;">Save Changes</button>
                </div>
            </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    /* MATCHING HOME THEME */
    :host { display: block; font-family: 'Outfit', sans-serif; height: 100vh; overflow: hidden; }
    .cyber-shell { height: 100%; color: var(--txt); display: flex; flex-direction: column; overflow-y: auto; overflow-x: hidden; }
    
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
    
    .actions { display: flex; gap: 10px; align-items: flex-start; flex-wrap: wrap; }
    input, select { padding: 8px; background: rgba(0,0,0,0.3); border: 1px solid var(--bord); color: var(--txt); border-radius: 4px; }
    .room-multiselect select { height: 80px; min-width: 120px; vertical-align: middle; }
    .create-btn { background: var(--pri); color: #000; padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; }
    
    .role-badge { font-size: 0.8rem; padding: 2px 6px; border: 1px solid var(--mut); border-radius: 4px; color: var(--mut); }
    .role-badge.admin { border-color: var(--sec); color: var(--sec); }
    
    .actions-cell button { background: rgba(255,255,255,0.1); color: var(--txt); border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; margin-right: 5px; }
    .actions-cell button:hover { background: rgba(255,255,255,0.2); }
    .actions-cell .delete-btn { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .actions-cell .delete-btn:hover { background: rgba(239, 68, 68, 0.4); }

    
    .delete-icon-btn {
      background: rgba(239, 68, 68, 0.1); 
      color: #ef4444; 
      width: 34px; height: 34px; 
      border-radius: 8px; 
      border: 1px solid rgba(239, 68, 68, 0.2); 
      cursor: pointer; 
      display: grid; 
      place-items: center; 
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .delete-icon-btn:hover {
      background: #ef4444; 
      color: white; 
      transform: scale(1.1); 
      box-shadow: 0 4px 12px rgba(239, 68, 68, 0.4);
      border-color: #ef4444;
    }
    .delete-icon-btn svg { width: 18px; height: 18px; stroke: currentColor; stroke-width: 2; fill: none; }
    .actions-cell .delete-btn:hover { background: rgba(239, 68, 68, 0.4); }
    
    .edit-icon-btn {
      background: rgba(59, 130, 246, 0.1); 
      color: #3b82f6; 
      width: 34px; height: 34px; 
      border-radius: 8px; 
      border: 1px solid rgba(59, 130, 246, 0.2); 
      cursor: pointer; 
      display: grid; 
      place-items: center; 
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      margin-right: 6px;
    }
    .edit-icon-btn:hover {
      background: #3b82f6; 
      color: white; 
      transform: scale(1.1); 
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
      border-color: #3b82f6;
    }
    .edit-icon-btn svg { width: 16px; height: 16px; stroke: currentColor; stroke-width: 2; fill: none; }

    .refresh-btn { 
      display: flex; align-items: center; gap: 8px; 
      background: transparent; color: var(--mut); 
      border: 1px solid var(--bord); padding: 6px 14px; 
      border-radius: 8px; cursor: pointer; transition: .2s; font-size: 0.9rem; font-weight: 500;
    }
    .refresh-btn:hover { color: var(--pri); border-color: var(--pri); background: rgba(59, 130, 246, 0.05); }
    .refresh-btn svg { transition: .4s; }
    .refresh-btn:hover svg { transform: rotate(180deg); }
    
    .section-label { display: block; font-size: 0.85rem; color: #94a3b8; margin: 8px 0 4px; }
    .room-multiselect { width: 100%; margin-top: 4px; }
    .checkbox-grid {
      display: grid; 
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); 
      gap: 8px; 
      max-height: 180px; 
      overflow-y: auto;
      background: rgba(0,0,0,0.2);
      padding: 10px;
      border-radius: 8px;
      border: 1px solid var(--bord);
    }
    .checkbox-item {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px;
      background: rgba(255,255,255,0.05);
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.9rem;
      transition: .2s;
      user-select: none;
    }
    .checkbox-item:hover { background: rgba(255,255,255,0.1); }
    .checkbox-item.selected { background: rgba(34, 211, 238, 0.15); border: 1px solid rgba(34, 211, 238, 0.3); color: #22d3ee; }
    
    .cb-box {
      width: 18px; height: 18px;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 4px;
      display: flex; align-items: center; justify-content: center;
    }
    .checkbox-item.selected .cb-box { border-color: #22d3ee; background: #22d3ee; }
    .cb-box svg { width: 14px; height: 14px; stroke: #0f172a; stroke-width: 3; fill: none; }
    
    /* Modals */
    .modal-backdrop {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(4px);
      display: flex; align-items: center; justify-content: center;
      z-index: 1000;
    }
    .modal-content {
      background: linear-gradient(180deg, #1e293b, #0f172a);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px; padding: 24px;
      width: 90%; max-width: 600px; max-height: 80vh; overflow-y: auto;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    .modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .modal-header h2 { margin: 0; font-size: 1.3rem; color: var(--txt); }
    .close-btn { background: transparent; border: none; color: var(--mut); font-size: 28px; cursor: pointer; }
    .close-btn:hover { color: #ef4444; }
    .section-label { display: block; color: var(--pri); font-size: 0.85rem; margin-bottom: 8px; font-weight: 500; }
    
    /* User Role Badges */
    .user-role-badge {
      font-size: 0.75rem;
      padding: 4px 8px;
      border-radius: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .user-role-badge.child {
      background: linear-gradient(135deg, #fef3c7, #fde68a);
      color: #d97706;
      border: 1px solid #f59e0b;
    }
    .user-role-badge.manager {
      background: linear-gradient(135deg, #dbeafe, #bfdbfe);
      color: #2563eb;
      border: 1px solid #3b82f6;
    }
    .user-role-badge.operator {
      background: linear-gradient(135deg, #d1fae5, #a7f3d0);
      color: #059669;
      border: 1px solid #10b981;
    }
    .user-role-badge.viewer {
      background: linear-gradient(135deg, #f3e8ff, #e9d5ff);
      color: #7c3aed;
      border: 1px solid #8b5cf6;
    }
    .user-role-badge.tenantadmin {
      background: linear-gradient(135deg, #fce7f3, #fbcfe8);
      color: #be185d;
      border: 1px solid #ec4899;
    }
    
    .action-btn.small {
      background: rgba(59, 130, 246, 0.1);
      color: #3b82f6;
      border: 1px solid rgba(59, 130, 246, 0.2);
      padding: 4px 8px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.8rem;
      margin-left: 8px;
      transition: all 0.2s;
    }
    .action-btn.small:hover {
      background: #3b82f6;
      color: white;
    }
  `]
})


export class SecurityComponent implements OnInit {
  activeTab: 'logs' | 'users' = 'logs';
  logs: any[] = [];
  users: any[] = [];
  availableRoles: any[] = []; // Dynamic roles
  rooms: any[] = []; // For room selection

  // Create User Form
  newUsername = '';
  newEmail = '';
  newRole = ''; // Stores Role ID (Guid)
  newAllowedRooms: string[] = []; // Selected room IDs

  // Edit User Form
  editingUser: any = null;
  editUserForm = {
    roleId: '',
    allowedRoomIds: [] as string[]
  };

  private apiUrl = 'http://localhost:5083/api/Security';

  constructor(
    private http: HttpClient,
    public themeService: ThemeService,
    public authService: AuthService,
    private roleService: RoleService,
    private dashboardApi: DashboardApiService,
    private auditLogService: AuditLogService
  ) { }

  ngOnInit() {
    this.loadLogs();
    this.loadUsers();
    this.loadRoles();
    this.loadRooms();
  }

  loadRooms() {
    this.roleService.getAvailableRooms().subscribe(rooms => {
      this.rooms = rooms;
    });
  }

  get isChildRole(): boolean {
    const role = this.availableRoles.find(r => r.id === this.newRole);
    return role?.name === 'Child'; // Ensure backend role name matches exactly
  }

  // ... existing methods ...

  loadLogs() {
    this.auditLogService.getRecentLogs(100).subscribe({
      next: (data) => this.logs = data,
      error: (err) => console.error('Failed to load logs', err)
    });
  }

  loadUsers() {
    this.http.get<any[]>(`${this.apiUrl}/users`).subscribe({
      next: (data) => this.users = data,
      error: (err) => console.error('Failed to load users', err)
    });
  }

  loadRoles() {
    this.http.get<any[]>('http://localhost:5083/api/Role?assignableOnly=true').subscribe({
      next: (data) => {
        this.availableRoles = data;
        console.log('Loaded assignable roles (excluding Admin):', this.availableRoles);
        // Set default role if none selected
        if (this.availableRoles.length > 0 && !this.newRole) {
          this.newRole = this.availableRoles[0].id;
        }
      },
      error: (err) => console.error('Error loading roles', err)
    });
  }

  // Child Stats Viewing
  viewingChildStats: any = null;

  viewChildStats(user: any) {
    if (!user.preferences) {
      alert('No stats available for this child yet.');
      return;
    }
    try {
      const prefs = JSON.parse(user.preferences);
      this.viewingChildStats = {
        user: user,
        stats: prefs.childStats || { stars: 0, studyTime: 0, tasks: [] }
      };
    } catch (e) {
      console.error('Error parsing child stats', e);
    }
  }

  closeStats() {
    this.viewingChildStats = null;
  }

  giveStar() {
    if (!this.viewingChildStats) return;
    this.viewingChildStats.stats.stars = (this.viewingChildStats.stats.stars || 0) + 1;

    // Save back to backend
    let prefs: any = {};
    try {
      prefs = JSON.parse(this.viewingChildStats.user.preferences || '{}');
    } catch { }

    prefs.childStats = this.viewingChildStats.stats;
    this.viewingChildStats.user.preferences = JSON.stringify(prefs); // update local model

    this.http.put(`http://localhost:5083/api/Security/user/${this.viewingChildStats.user.id}/preferences`, {
      preferences: JSON.stringify(prefs)
    }).subscribe({
      next: () => alert('Star given! 🌟'),
      error: (err) => console.error('Failed to give star', err)
    });
  }

  saveStats() {
    let prefs: any = {};
    try { prefs = JSON.parse(this.viewingChildStats.user.preferences || '{}'); } catch { }
    prefs.childStats = this.viewingChildStats.stats;
    this.viewingChildStats.user.preferences = JSON.stringify(prefs);

    this.http.put(`http://localhost:5083/api/Security/user/${this.viewingChildStats.user.id}/preferences`, {
      preferences: JSON.stringify(prefs)
    }).subscribe({
      next: () => console.log('Stats updated'),
      error: (err) => console.error('Failed to save stats', err)
    });
  }

  approveTask(task: any) {
    if (task.status === 'approved') return;
    task.status = 'approved';
    this.viewingChildStats.stats.stars = (this.viewingChildStats.stats.stars || 0) + 1;
    this.saveStats();
  }

  rejectTask(task: any) {
    if (confirm('Reject this task? Status will be reset to TODO.')) {
      task.status = 'todo';
      this.saveStats();
    }
  }

  formatTime(min: number) {
    return min + 'm';
  }

  toggleRoomAccess(roomId: string) {
    if (this.newAllowedRooms.includes(roomId)) {
      this.newAllowedRooms = this.newAllowedRooms.filter(id => id !== roomId);
    } else {
      this.newAllowedRooms.push(roomId);
    }
  }

  createUser() {
    if (!this.newUsername || !this.newEmail || !this.newRole) return;

    const payload: any = {
      userName: this.newUsername,
      email: this.newEmail,
      roleId: this.newRole
    };

    if (this.isChildRole) {
      const prefs = {
        allowedRoomIds: this.newAllowedRooms,
        theme: 'child'
      };
      payload.preferences = JSON.stringify(prefs);
    }

    this.http.post(`${this.apiUrl}/user`, payload).subscribe({
      next: () => {
        // Reset form
        this.newUsername = '';
        this.newEmail = '';
        this.newRole = this.availableRoles.length > 0 ? this.availableRoles[0].id : '';
        this.newAllowedRooms = [];
        this.loadUsers();
      },
      error: (err) => console.error('Failed to create user', err)
    });
  }

  onNewRoleChange() {
    const role = this.availableRoles.find(r => r.id === this.newRole);
    if (role && role.name === 'Child') {
      // Fetch role details to get default allowed rooms
      this.roleService.getRoleById(role.id).subscribe({
        next: (details) => {
          if (details.allowedRooms && details.allowedRooms.length > 0) {
            this.newAllowedRooms = [...details.allowedRooms];
            console.log('Applied default rooms from Child role:', this.newAllowedRooms);
          }
        },
        error: (err) => console.error('Failed to fetch role defaults', err)
      });
    }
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

  // Edit User Methods
  openEditUser(user: any) {
    this.editingUser = user;
    // Fetch full user details including allowedRoomIds
    this.http.get<any>(`${this.apiUrl}/user/${user.id}`).subscribe({
      next: (data) => {
        let allowedRooms = data.allowedRoomIds || [];
        // If not at root, check preferences
        if (allowedRooms.length === 0 && data.preferences) {
          try {
            const prefs = JSON.parse(data.preferences);
            if (prefs.allowedRoomIds) allowedRooms = prefs.allowedRoomIds;
          } catch { }
        }

        this.editUserForm = {
          roleId: data.roleId,
          allowedRoomIds: allowedRooms
        };
      },
      error: () => {
        // Fallback to basic data
        const role = this.availableRoles.find(r => r.name === user.role);
        this.editUserForm = {
          roleId: role?.id || '',
          allowedRoomIds: []
        };
      }
    });
  }

  closeEditUser() {
    this.editingUser = null;
    this.editUserForm = { roleId: '', allowedRoomIds: [] };
  }

  get isEditUserChildRole(): boolean {
    const role = this.availableRoles.find(r => r.id === this.editUserForm.roleId);
    return role?.name === 'Child';
  }

  toggleEditUserRoomAccess(roomId: string) {
    if (this.editUserForm.allowedRoomIds.includes(roomId)) {
      this.editUserForm.allowedRoomIds = this.editUserForm.allowedRoomIds.filter(id => id !== roomId);
    } else {
      this.editUserForm.allowedRoomIds.push(roomId);
    }
  }

  saveEditUser() {
    if (!this.editingUser) return;

    const payload: any = {
      roleId: this.editUserForm.roleId
    };

    // Only send allowedRoomIds if Child role
    if (this.isEditUserChildRole) {
      // Preserve existing preferences (like theme) and update allowedRoomIds
      let currentPrefs = {};
      try {
        if (this.editingUser.preferences) {
          currentPrefs = JSON.parse(this.editingUser.preferences);
        }
      } catch { }

      const updatedPrefs = { ...currentPrefs, allowedRoomIds: this.editUserForm.allowedRoomIds };
      payload.preferences = JSON.stringify(updatedPrefs);
    }

    this.http.put(`${this.apiUrl}/user/${this.editingUser.id}`, payload).subscribe({
      next: () => {
        alert('User updated successfully!');
        this.closeEditUser();
        this.loadUsers();
      },
      error: (err) => {
        console.error('Failed to update user', err);
        alert('Failed to update user: ' + (err?.error?.message || err.message));
      }
    });
  }
}
