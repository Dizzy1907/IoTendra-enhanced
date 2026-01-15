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
    <div class="security-root">
      <div class="bg-layer"></div>
      <div class="glass-overlay"></div>

      <div class="main-content">
        <!-- Header -->
        <header class="sec-header">
          <div class="header-title">
            <div class="icon-box">
              <svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div>
              <h1>Security Operations</h1>
              <span class="subtitle">System Monitor & Access Control</span>
            </div>
          </div>
          
          <div class="header-controls">
            <div class="tab-pill">
              <button [class.active]="activeTab === 'logs'" (click)="activeTab = 'logs'">
                <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                logs
              </button>
              <button [class.active]="activeTab === 'users'" (click)="activeTab = 'users'">
                <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                users
              </button>
            </div>
          </div>
        </header>

        <!-- CONTENT AREA -->
        <div class="content-body">
          
          <!-- === ACTIVITY LOGS === -->
          <div *ngIf="activeTab === 'logs'" class="glass-card full-height fade-in">
             <div class="card-header">
               <h2>Activity Stream</h2>
               <button class="action-btn-neon" (click)="loadLogs()">
                 <svg [class.spinning]="isLoadingLogs" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                 Refresh Data
               </button>
             </div>

             <div class="table-container">
               <table class="modern-table">
                 <thead>
                   <tr>
                     <th>Time</th>
                     <th>User</th>
                     <th>Event Type</th>
                     <th>Actor</th>
                     <th>Details</th>
                   </tr>
                 </thead>
                 <tbody>
                   <tr *ngFor="let log of logs">
                     <td class="time-col">{{ log.timestamp | date:'MMM d, HH:mm:ss' }}</td>
                     <td class="user-col">{{ log.username }}</td>
                     <td>
                       <span class="status-pill" 
                             [class.success]="log.eventType?.includes('SUCCESS') || log.eventType === 'LOGIN'" 
                             [class.fail]="log.eventType?.includes('FAIL')">
                         {{ log.eventType || 'Unknown' }}
                       </span>
                     </td>
                     <td class="dim-col">{{ log.actorUsername || '-' }}</td>
                     <td class="desc-col">{{ log.details || '-' }}</td>
                   </tr>
                 </tbody>
               </table>
             </div>
          </div>

          <!-- === USER MANAGEMENT === -->
          <div *ngIf="activeTab === 'users'" class="users-layout fade-in">
             
             <!-- 1. Authorized Users -->
             <div class="glass-card user-list-card">
                <div class="card-header">
                  <h2>Authorized Users</h2>
                  <div class="stats-mini">
                    <span>Total: <strong>{{users.length}}</strong></span>
                  </div>
                </div>
                
                <div class="user-grid-list">
                  <div class="user-card-item" *ngFor="let u of users">
                     <div class="u-avatar" [ngClass]="u.role.toLowerCase()">
                        {{u.userName.charAt(0).toUpperCase()}}
                     </div>
                     <div class="u-info">
                        <div class="u-name">{{u.userName}}</div>
                        <div class="u-role">{{u.role}}</div>
                     </div>
                     <div class="u-status">
                         <span class="dot" [class.active]="u.isActive"></span>
                         {{u.isActive ? 'Active' : 'Disabled'}}
                     </div>
                     <div class="u-actions" *ngIf="u.role !== 'Admin'">
                        <button (click)="viewChildStats(u)" *ngIf="u.role === 'Child'" title="Stats" class="icon-btn mb-1">📊</button>
                        <button (click)="openEditUser(u)" title="Edit" class="icon-btn edit">✏️</button>
                        <button (click)="deleteUser(u)" title="Delete" class="icon-btn delete">🗑️</button>
                     </div>
                  </div>
                </div>
             </div>

             <!-- 2. Create User Form -->
             <div class="glass-card create-access-card">
                <div class="card-header subheading">
                   <h3>Create New Access</h3>
                </div>
                
                <div class="form-grid">
                   <div class="input-group">
                      <label>Username</label>
                      <input type="text" [(ngModel)]="newUsername" placeholder="e.g. JohnDoe">
                   </div>
                   
                   <div class="input-group">
                      <label>Email Address</label>
                      <input type="email" [(ngModel)]="newEmail" placeholder="john@example.com">
                   </div>
                   
                   <div class="input-group">
                      <label>Role Assignment</label>
                      <select [(ngModel)]="newRole" (change)="onNewRoleChange()">
                          <option value="" disabled>Select Role</option>
                          <option *ngFor="let r of availableRoles" [value]="r.id">{{ r.name }}</option>
                      </select>
                   </div>

                   <!-- Room Permission (Child) -->
                   <div class="room-selector" *ngIf="isChildRole">
                      <label>Room Access Permissions</label>
                      <div class="room-chips">
                         <div class="room-chip" *ngFor="let room of rooms"
                              [class.selected]="newAllowedRooms.includes(room.id)"
                              (click)="toggleRoomAccess(room.id)">
                            {{room.name}}
                         </div>
                      </div>
                   </div>

                   <button class="create-submit-btn" (click)="createUser()">
                      <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      Provision User
                   </button>
                </div>
             </div>
            
             <!-- 3. Role Definitions -->
             <div class="glass-card roles-card">
                <div class="card-header subheading">
                   <h3>Role Definitions</h3>
                </div>
                <app-role-management [embedded]="true"></app-role-management>
             </div>
          </div>

        </div> <!-- End Content Body -->

      </div>
    
      <!-- MODALS (Re-styled) -->
      <div class="modal-overlay" *ngIf="viewingChildStats || editingUser">
          
          <!-- Child Stats Modal -->
          <div class="modal-glass" *ngIf="viewingChildStats">
              <div class="modal-head">
                  <h3>User Progress: {{ viewingChildStats.user.userName }}</h3>
                  <button class="close-icon" (click)="closeStats()">×</button>
              </div>
              <div class="modal-body">
                   <div class="stats-row">
                      <div class="stat-box gold">
                         <div class="val">{{ viewingChildStats.stats.stars }}</div>
                         <div class="lbl">Stars Earned</div>
                         <button class="mini-btn gold" (click)="giveStar()">+ Award</button>
                      </div>
                      <div class="stat-box blue">
                         <div class="val">{{ viewingChildStats.stats.studyTime }}m</div>
                         <div class="lbl">Study Time</div>
                      </div>
                   </div>
                   
                   <h4>Pending Missions</h4>
                   <div class="missions-list">
                      <div class="mission-item" *ngFor="let t of viewingChildStats.stats.tasks">
                          <div class="m-text">
                             <span [class.done]="t.status==='approved'">{{ t.text }}</span>
                             <small>{{t.duration}} min</small>
                          </div>
                          <div class="m-actions" *ngIf="t.status === 'pending'">
                             <button class="action-check" (click)="approveTask(t)">✓</button>
                             <button class="action-x" (click)="rejectTask(t)">✗</button>
                          </div>
                          <div class="m-status approved" *ngIf="t.status === 'approved'">Approved</div>
                      </div>
                      <div *ngIf="!viewingChildStats.stats.tasks?.length" class="empty-msg">No active missions</div>
                   </div>
              </div>
          </div>

          <!-- Edit User Modal -->
          <div class="modal-glass" *ngIf="editingUser">
              <div class="modal-head">
                  <h3>Edit Profile: {{ editingUser.userName }}</h3>
                  <button class="close-icon" (click)="closeEditUser()">×</button>
              </div>
              <div class="modal-body">
                   <div class="input-group">
                      <label>Update Role</label>
                      <select [(ngModel)]="editUserForm.roleId">
                          <option *ngFor="let r of availableRoles" [value]="r.id">{{ r.name }}</option>
                      </select>
                   </div>
                   
                   <div class="room-selector mt-4" *ngIf="isEditUserChildRole">
                      <label>Access Areas</label>
                      <div class="room-chips">
                          <div class="room-chip" *ngFor="let room of rooms"
                              [class.selected]="editUserForm.allowedRoomIds.includes(room.id)"
                              (click)="toggleEditUserRoomAccess(room.id)">
                            {{room.name}}
                         </div>
                      </div>
                   </div>
                   
                   <div class="modal-footer">
                       <button class="btn-ghost" (click)="closeEditUser()">Cancel</button>
                       <button class="btn-primary" (click)="saveEditUser()">Save Changes</button>
                   </div>
              </div>
          </div>

      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100vh;
      overflow: hidden;
      font-family: 'Inter', sans-serif;
    }

    /* BACKGROUND & LAYOUT */
    .security-root {
      position: relative;
      width: 100%;
      height: 100%;
      /* Background handled by bg-layer */
    }
    
    .bg-layer {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      z-index: 0;
      transition: opacity 0.3s ease;
    }

    /* Dark theme background */
    :host[data-theme="dark"] .bg-layer {
      background-image: url('/assets/backgrounds/security.png');
    }

    /* Light theme background */
    :host[data-theme="light"] .bg-layer {
      background-image: url('/assets/backgrounds/light.png');
      filter: blur(15px) brightness(0.8); /* Added blur for background feel */
    }

    /* Overlay removed as requested */
    .glass-overlay { display: none; }

    .main-content {
      position: relative;
      z-index: 2;
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: 0 40px 80px; /* Increased bottom padding */
      overflow-y: auto;
    }

    /* HEADER - Transparent & Clean */
    .sec-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0 20px; /* Reduced top padding to move it up */
      /* No border, no background, directly on image */
      margin-bottom: 20px;
    }
    .header-title {
      display: flex;
      align-items: center;
      gap: 20px;
    }
    .icon-box {
      width: 56px; height: 56px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      display: grid; place-items: center;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
    }
    .icon-box svg { width: 32px; height: 32px; fill: white; }
    
    h1 {
      font-size: 1.5rem;
      font-weight: 800;
      margin: 0;
      color: #fff;
      text-shadow: 0 4px 12px rgba(0,0,0,0.5);
      letter-spacing: -0.5px;
    }
    .subtitle { 
      font-size: 0.85rem; 
      color: rgba(255, 255, 255, 0.8); 
      font-weight: 500; 
      text-shadow: 0 2px 4px rgba(0,0,0,0.5);
    }

    /* TABS - Floating Glass Buttons */
    .tab-pill {
      background: transparent;
      padding: 0;
      display: flex;
      gap: 16px;
      border: none;
    }
    .tab-pill button {
      background: rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.7);
      padding: 10px 24px;
      border-radius: 12px;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.95rem;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: all 0.3s ease;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .tab-pill button:hover { 
      background: rgba(255, 255, 255, 0.15); 
      color: #fff; 
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.3);
    }
    .tab-pill button.active {
      background: rgba(56, 189, 248, 0.2);
      color: #38bdf8;
      border-color: rgba(56, 189, 248, 0.4);
      box-shadow: 0 0 20px rgba(56, 189, 248, 0.2);
    }
    .tab-pill button.active svg { stroke: #38bdf8; }

    /* CARDS & CONTAINERS */
    .glass-card {
      background: rgba(80, 80, 80, 0.25) !important; /* Unified transparent gray */
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 24px;
      padding: 24px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
    }
    .full-height { 
      flex: 1; 
      overflow: hidden; 
      display: flex; 
      flex-direction: column; 
      max-height: calc(100vh - 320px); /* Limit height to avoid bottom waves */
    }
    
    .card-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    .card-header h2 { font-size: 1.4rem; font-weight: 700; color: #fff; margin: 0; }
    .card-header.subheading h3 { font-size: 1.1rem; color: rgba(255,255,255,0.7); margin: 0; }

    /* BUTTONS */
    .action-btn-neon {
      background: rgba(34, 211, 238, 0.1);
      border: 1px solid rgba(34, 211, 238, 0.3);
      color: #22d3ee;
      padding: 8px 16px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
      display: flex; align-items: center; gap: 8px;
      transition: .3s;
    }
    .action-btn-neon:hover {
      background: rgba(34, 211, 238, 0.2);
      box-shadow: 0 0 15px rgba(34, 211, 238, 0.2);
    }
    .action-btn-neon svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; }
    
    .create-submit-btn {
      width: 100%;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #fff;
      border: none;
      padding: 14px;
      border-radius: 12px;
      font-weight: 600;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      margin-top: 20px;
      transition: .3s;
      font-size: 1rem;
    }
    .create-submit-btn:hover { transform: translateY(-2px); box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4); }
    .create-submit-btn svg { width: 20px; height: 20px; stroke: currentColor; stroke-width: 2; }

    /* TABLE */
    .table-container {
      flex: 1; overflow-y: auto; overflow-x: auto;
      border-radius: 16px;
      background: rgba(0, 0, 0, 0.15); /* Slightly darker table well */
      border: 1px solid rgba(255,255,255,0.05);
    }
    .modern-table { width: 100%; border-collapse: collapse; min-width: 800px; }
    .modern-table th {
      text-align: left;
      padding: 18px 20px;
      color: rgba(255,255,255,0.8);
      font-weight: 700;
      text-transform: uppercase;
      font-size: 0.75rem;
      letter-spacing: 1px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(80, 80, 80, 0.4);
      position: sticky; top: 0; backdrop-filter: blur(10px);
      z-index: 10;
    }
    .modern-table td {
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.03);
      font-size: 0.95rem;
      color: rgba(255,255,255,0.9);
    }
    .modern-table tr:last-child td { border-bottom: none; }
    .modern-table tr:hover { background: rgba(255, 255, 255, 0.05); }
    
    .time-col { color: rgba(255,255,255,0.6); font-family: 'JetBrains Mono', monospace; font-size: 0.85rem !important; }
    .user-col { font-weight: 600; color: #fff; }
    .dim-col { color: rgba(255,255,255,0.5); }
    
    .status-pill {
      padding: 6px 12px; border-radius: 99px;
      font-size: 0.7rem; font-weight: 800;
      background: rgba(255, 255, 255, 0.1);
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .status-pill.success { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
    .status-pill.fail { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
    
    /* USERS LIST LAYOUT - 4 COLUMNS */
    .users-layout {
      display: grid; 
      /* Layout: [User List (Flexible)] [Create Access (Fixed)] [Roles Wrapper (Auto)] */
      grid-template-columns: minmax(300px, 1fr) 340px minmax(500px, auto); 
      gap: 30px;
      height: 100%;
      overflow: hidden;
      padding-bottom: 20px;
    }

    @media (max-width: 1600px) {
      .users-layout {
         /* On smaller screens, allow it to wrap */
         grid-template-columns: 1fr 340px; 
         grid-template-rows: auto auto;
         overflow-y: auto;
      }
      .roles-card { grid-column: 1 / -1; }
    }
    @media (max-width: 900px) { .users-layout { grid-template-columns: 1fr; } }

    .user-list-card, .create-access-card, .roles-card {
        max-height: calc(100vh - 320px); /* Reduced height to avoid waves */
        display: flex; 
        flex-direction: column;
        overflow: hidden;
    }

    /* ROLES CARD WRAPPER - TRANSPARENT */
    /* This wraps the app-role-management component. 
       We make it transparent so the child containers show as separate cards on the background. */
    .roles-card { 
      background: transparent !important; 
      border: none; 
      box-shadow: none; 
      backdrop-filter: none; 
      padding: 0;
      /* Ensure it fills height if needed, but let content dictate */
      height: 100%;
      max-height: calc(100vh - 320px); /* Match other cards */
    }
    
    /* Hide the header inside the wrapper since individual cards have headers */
    .roles-card > .card-header { display: none; }

    .form-grid { overflow-y: auto; padding-right: 5px; }

    .user-grid-list {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 20px;
      overflow-y: auto; padding-right: 4px; flex: 1;
    }
    
    .create-access-card { flex-shrink: 0; }
    
    /* USER CARDS ITEM */
    .user-card-item {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      padding: 20px;
      display: flex; flex-direction: column; align-items: center; text-align: center;
      transition: .3s;
      position: relative;
    }
    .user-card-item:hover {
      background: rgba(255, 255, 255, 0.08);
      transform: translateY(-4px);
      border-color: rgba(255, 255, 255, 0.2);
      box-shadow: 0 10px 30px rgba(0,0,0,0.2);
    }
    
    .u-avatar {
      width: 56px; height: 56px; border-radius: 50%;
      background: #334155; color: #fff;
      display: grid; place-items: center; font-weight: 700; font-size: 1.4rem;
      margin-bottom: 16px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .u-avatar.admin { background: linear-gradient(135deg, #6366f1, #4f46e5); box-shadow: 0 4px 15px rgba(99, 102, 241, 0.4); }
    .u-avatar.child { background: linear-gradient(135deg, #f59e0b, #d97706); box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4); }
    
    .u-name { font-weight: 700; font-size: 1.1rem; color: #fff; margin-bottom: 4px; }
    .u-role { font-size: 0.8rem; color: rgba(255,255,255,0.6); margin-bottom: 16px; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; }
    
    .u-status { 
      font-size: 0.85rem; color: rgba(255,255,255,0.8); display: flex; align-items: center; gap: 8px; 
      margin-bottom: 16px; background: rgba(0,0,0,0.2); padding: 4px 10px; border-radius: 20px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #ef4444; }
    .dot.active { background: #10b981; box-shadow: 0 0 8px #10b981; }
    
    .u-actions { display: flex; gap: 10px; justify-content: center; width: 100%; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 16px; }
    .icon-btn {
      width: 32px; height: 32px; border-radius: 8px;
      border: none; background: rgba(255,255,255,0.05);
      color: rgba(255,255,255,0.7); cursor: pointer; transition: .2s;
      display: grid; place-items: center; font-size: 1rem;
    }
    .icon-btn:hover { background: rgba(255,255,255,0.15); color: #fff; transform: scale(1.1); }
    .icon-btn.delete:hover { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
    
    /* FORMS */
    .form-grid { display: flex; flex-direction: column; gap: 20px; }
    .input-group label { display: block; font-size: 0.9rem; color: rgba(255,255,255,0.7); margin-bottom: 8px; font-weight: 500; }
    .input-group input, .input-group select {
      width: 100%;
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 12px;
      color: #fff;
      font-family: inherit;
      transition: .2s;
    }
    .input-group input:focus, .input-group select:focus { 
      outline: none; 
      border-color: #38bdf8; 
      background: rgba(0,0,0,0.3);
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.1);
    }
    
    .room-chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
    .room-chip {
      padding: 6px 12px; border-radius: 8px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid transparent;
      font-size: 0.85rem; cursor: pointer; color: rgba(255,255,255,0.6);
      transition: .2s;
    }
    .room-chip.selected {
      background: rgba(56, 189, 248, 0.15);
      border-color: rgba(56, 189, 248, 0.3);
      color: #38bdf8;
      font-weight: 600;
    }
    
    .roles-embed { height: 100%; display: block; }

    /* MODAL */
    .modal-overlay {
      position: fixed; inset: 0; z-index: 100;
      background: rgba(0,0,0,0.7); backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center;
    }
    .modal-glass {
      background: #1e293b;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 20px;
      width: 500px; max-width: 90%;
      padding: 30px;
      box-shadow: 0 25px 60px rgba(0,0,0,0.6);
    }
    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 16px; }
    .modal-head h3 { margin: 0; color: #fff; font-size: 1.3rem; }
    .close-icon { background: none; border: none; font-size: 1.8rem; color: #94a3b8; cursor: pointer; transition: .2s; }
    .close-icon:hover { color: #fff; }

    /* ... rest of styles (child stats etc) ... */
    .stats-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .stat-box { background: rgba(0,0,0,0.2); padding: 16px; border-radius: 12px; text-align: center; }
    .stat-box.gold { border-top: 3px solid #f59e0b; color: #f59e0b; }
    .stat-box.blue { border-top: 3px solid #3b82f6; color: #3b82f6; }
    .val { font-size: 1.8rem; font-weight: 700; margin-bottom: 4px; }
    .lbl { font-size: 0.8rem; opacity: 0.8; }
    
    .mission-item {
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .m-text { display: flex; flex-direction: column; }
    .m-text small { font-size: 0.75rem; color: #64748b; }
    .action-check { background: #10b981; color: #fff; border: none; border-radius: 4px; padding: 4px 8px; margin-right: 4px; cursor: pointer; }
    .action-x { background: #ef4444; color: #fff; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; }
    
    /* ================== LIGHT MODE ARTISTIC OVERHAUL - EYE COMFORT REFINEMENT ==================  */
    :host-context([data-theme="light"]) h1 {
      color: #0f172a !important;
      text-shadow: 0 2px 10px rgba(255, 255, 255, 0.8), 0 0 20px rgba(37, 99, 235, 0.1);
      font-weight: 850;
      letter-spacing: -0.6px;
    }
    :host-context([data-theme="light"]) .subtitle {
      color: #334155 !important;
      font-weight: 700;
      text-shadow: 0 1px 2px rgba(255, 255, 255, 0.5);
      letter-spacing: 0.2px;
    }
    :host-context([data-theme="light"]) .icon-box {
      background: rgba(226, 232, 240, 0.6) !important;
      border: 1px solid rgba(255, 255, 255, 0.7);
      box-shadow: 0 8px 32px rgba(37, 99, 235, 0.08);
    }
    :host-context([data-theme="light"]) .icon-box svg { fill: #2563eb; filter: drop-shadow(0 0 4px rgba(37, 99, 235, 0.2)); }

    /* Light Mode Tabs - Soft Liquid Sync */
    :host-context([data-theme="light"]) .tab-pill button {
      background: rgba(226, 232, 240, 0.4);
      color: #475569;
      border: 1px solid rgba(255, 255, 255, 0.6);
      font-weight: 750;
    }
    :host-context([data-theme="light"]) .tab-pill button:hover {
      background: rgba(255, 255, 255, 0.6);
      color: #0f172a;
    }

    /* Soft Arctic Glass for Main Cards */
    :host-context([data-theme="light"]) .glass-card {
      background: rgba(226, 232, 240, 0.45) !important; /* Arctic tint break whiteness */
      border: 1px solid rgba(255, 255, 255, 0.6);
      box-shadow: 
        0 15px 50px rgba(0, 0, 0, 0.03),
        inset 0 1px 1px rgba(255, 255, 255, 0.5);
      backdrop-filter: blur(45px) saturate(180%);
      -webkit-backdrop-filter: blur(45px) saturate(180%);
    }
    :host-context([data-theme="light"]) .card-header h2 {
      color: #0f172a !important;
      font-weight: 850;
    }

    /* Softened Table Contrast */
    :host-context([data-theme="light"]) .table-container {
      background: rgba(255, 255, 255, 0.3) !important;
      border: none;
    }
    :host-context([data-theme="light"]) .modern-table th {
      background: rgba(203, 213, 225, 0.3) !important; /* Porcelain matte header */
      color: #1e40af !important;
      font-weight: 800;
      border-bottom: 2px solid rgba(37, 99, 235, 0.05);
    }
    :host-context([data-theme="light"]) .modern-table td {
      color: #1e293b !important;
      border-bottom: 1px solid rgba(0, 0, 0, 0.02);
      font-weight: 600;
    }
    :host-context([data-theme="light"]) .time-col { color: #64748b !important; font-weight: 700; }
    :host-context([data-theme="light"]) .user-col { color: #0f172a !important; font-weight: 800; }
    :host-context([data-theme="light"]) .dim-col { color: #94a3b8 !important; }

    /* Light Mode Users List Comfort */
    :host-context([data-theme="light"]) .user-card-item {
      background: rgba(255, 255, 255, 0.5) !important;
      border: 1px solid rgba(255, 255, 255, 0.8);
    }
    :host-context([data-theme="light"]) .u-name { color: #0f172a !important; }
    :host-context([data-theme="light"]) .u-role { color: #475569 !important; font-weight: 700; }
    :host-context([data-theme="light"]) .u-status { background: #f1f5f9 !important; color: #475569 !important; }

    /* Modal Comfort Tuning */
    :host-context([data-theme="light"]) .modal-glass {
      background: #f8fafc !important; /* Off-white for comfort */
      box-shadow: 0 40px 100px rgba(0, 0, 0, 0.15);
    }

    /* Background Softening */
    :host-context([data-theme="light"]) .bg-layer {
       filter: brightness(1.02) saturate(1.05);
    }

    .spinning { animation: spin 1s linear infinite; }
    @keyframes spin { 100% { transform: rotate(360deg); } }
    
    .fade-in { animation: fadeIn 0.4s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    
    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
  `]
})


export class SecurityComponent implements OnInit {
  activeTab: 'logs' | 'users' = 'logs';
  isLoadingLogs = false; // Added property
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
    this.isLoadingLogs = true;
    this.auditLogService.getRecentLogs(100).subscribe({
      next: (data) => {
        this.logs = data;
        this.isLoadingLogs = false;
      },
      error: (err) => {
        console.error('Failed to load logs', err);
        this.isLoadingLogs = false;
      }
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
      payload.allowedRoomIds = this.editUserForm.allowedRoomIds;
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
