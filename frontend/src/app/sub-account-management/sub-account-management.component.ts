import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SubAccountService, SubAccount, CreateSubAccountRequest } from '../services/sub-account.service';

@Component({
  selector: 'app-sub-account-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="management-shell">
      <!-- Header -->
      <header class="page-header">
        <div class="header-left">

          <div class="title-group">
            <h1>🏠 Sub-Account Management</h1>
            <p class="subtitle">Organize your smart home into rooms and zones</p>
          </div>
        </div>
      </header>

      <!-- Stats Row -->
      <div class="stats-row">
        <div class="stat-card">
          <span class="stat-icon">🚪</span>
          <div class="stat-info">
            <span class="stat-value">{{subAccounts.length}}</span>
            <span class="stat-label">Total Rooms</span>
          </div>
        </div>
        <div class="stat-card">
          <span class="stat-icon">📱</span>
          <div class="stat-info">
            <span class="stat-value">{{getTotalDevices()}}</span>
            <span class="stat-label">Devices Assigned</span>
          </div>
        </div>
      </div>

      <!-- Main Grid -->
      <div class="content-grid">
        
        <!-- Rooms List -->
        <div class="card rooms-list">
          <div class="card-header">
            <h2>Your Rooms & Zones</h2>
          </div>
          
          <div class="rooms-grid" *ngIf="subAccounts.length > 0; else emptyState">
            <div class="room-card" *ngFor="let room of subAccounts">
              <div class="room-visual">
                <span class="room-emoji">{{getRoomEmoji(room.name)}}</span>
              </div>
              <div class="room-details">
                <h3>{{room.name}}</h3>
                <p class="room-desc">{{room.description || 'No description'}}</p>
                <div class="room-meta">
                  <span class="device-count" *ngIf="getDeviceCount(room) > 0">
                    📱 {{getDeviceCount(room)}} devices
                  </span>
                </div>
              </div>
              <div class="room-actions">
                <button class="action-btn edit" title="Assign User" (click)="assignUser(room.id)">
                  <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
                </button>
                <button class="action-btn delete" title="Delete" (click)="deleteSubAccount(room.id)">
                  <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
          </div>
          
          <ng-template #emptyState>
            <div class="empty-state">
              <span class="empty-icon">🏡</span>
              <h3>No rooms yet</h3>
              <p>Create your first room to organize devices</p>
            </div>
          </ng-template>
        </div>

        <!-- Create Room Card -->
        <div class="card create-room">
          <div class="card-header">
            <h2>➕ Add New Room</h2>
          </div>
          
          <div class="form-content">
            <div class="form-group">
              <label>Room Name</label>
              <input type="text" [(ngModel)]="newSubAccount.name" placeholder="e.g. Kitchen, Garage, Parent Bedroom" />
            </div>

            <div class="form-group">
              <label>Description (optional)</label>
              <textarea [(ngModel)]="newSubAccount.description" placeholder="What devices or purpose..." rows="3"></textarea>
            </div>

            <button class="btn-primary" (click)="createSubAccount()" [disabled]="!newSubAccount.name || isLoading">
              <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
              {{isLoading ? 'Creating...' : 'Create Room'}}
            </button>
            
            <div class="success-msg" *ngIf="successMessage">{{successMessage}}</div>
            <div class="error-msg" *ngIf="errorMessage">{{errorMessage}}</div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host { display: block; font-family: 'Outfit', sans-serif; height: 100vh; overflow: hidden; background: #0a0c12; color: #f5f5f5; }
    
    .management-shell { 
      padding: 30px 50px; 
      max-width: 1400px; 
      margin: 0 auto; 
      max-height: 90vh;
      overflow-y: auto;
      padding-bottom: 100px;
    }
    
    /* Custom Scrollbar */
    .management-shell::-webkit-scrollbar {
      width: 8px;
    }
    
    .management-shell::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 10px;
    }
    
    .management-shell::-webkit-scrollbar-thumb {
      background: var(--pri);
      border-radius: 10px;
      transition: background 0.3s ease;
    }
    
    .management-shell::-webkit-scrollbar-thumb:hover {
      background: rgba(168, 85, 247, 0.8);
    }
    
    /* Header */
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
    .header-left { display: flex; align-items: center; gap: 20px; }
    .back-btn { display: flex; align-items: center; gap: 8px; color: #94a3b8; text-decoration: none; padding: 10px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); transition: all .2s; }
    .back-btn:hover { color: #22d3ee; border-color: #22d3ee; }
    .back-btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2; }
    .title-group h1 { margin: 0; font-size: 1.8rem; font-weight: 700; }
    .subtitle { margin: 4px 0 0; color: #64748b; font-size: 0.95rem; }

    /* Stats */
    .stats-row { display: flex; gap: 20px; margin-bottom: 30px; }
    .stat-card { display: flex; align-items: center; gap: 16px; padding: 20px 28px; background: linear-gradient(135deg, rgba(34,211,238,0.1), rgba(56,189,248,0.05)); border: 1px solid rgba(34,211,238,0.2); border-radius: 16px; flex: 1; max-width: 280px; }
    .stat-icon { font-size: 2rem; }
    .stat-info { display: flex; flex-direction: column; }
    .stat-value { font-size: 1.6rem; font-weight: 700; color: #22d3ee; }
    .stat-label { font-size: 0.85rem; color: #94a3b8; }

    /* Cards */
    .content-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 30px; }
    @media(max-width: 1000px) { .content-grid { grid-template-columns: 1fr; } }
    
    .card { background: linear-gradient(135deg, rgba(15,23,42,0.9), rgba(30,41,59,0.7)); border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 28px; backdrop-filter: blur(10px); }
    .card-header { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .card-header h2 { margin: 0; font-size: 1.25rem; font-weight: 600; }

    /* Rooms Grid */
    .rooms-grid { display: flex; flex-direction: column; gap: 14px; }
    .room-card { display: flex; align-items: center; gap: 18px; padding: 20px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; transition: all .25s; }
    .room-card:hover { background: rgba(255,255,255,0.06); border-color: rgba(168,85,247,0.3); transform: translateX(4px); }
    .room-visual { width: 56px; height: 56px; background: linear-gradient(135deg, rgba(168,85,247,0.2), rgba(139,92,246,0.1)); border-radius: 14px; display: grid; place-items: center; }
    .room-emoji { font-size: 1.8rem; }
    .room-details { flex: 1; }
    .room-details h3 { margin: 0 0 4px; font-size: 1.1rem; font-weight: 600; }
    .room-desc { margin: 0; font-size: 0.85rem; color: #94a3b8; }
    .room-meta { margin-top: 8px; }
    .device-count { font-size: 0.8rem; color: #a78bfa; background: rgba(168,85,247,0.1); padding: 4px 10px; border-radius: 6px; }
    
    .room-actions { display: flex; gap: 8px; }
    .action-btn { width: 38px; height: 38px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03); cursor: pointer; display: grid; place-items: center; transition: all .2s; }
    .action-btn svg { width: 18px; height: 18px; stroke: #94a3b8; fill: none; stroke-width: 2; }
    .action-btn.edit:hover { background: rgba(34,211,238,0.15); border-color: #22d3ee; }
    .action-btn.edit:hover svg { stroke: #22d3ee; }
    .action-btn.delete:hover { background: rgba(239,68,68,0.15); border-color: #ef4444; }
    .action-btn.delete:hover svg { stroke: #ef4444; }

    .empty-state { text-align: center; padding: 40px; }
    .empty-icon { font-size: 3rem; opacity: 0.5; }
    .empty-state h3 { margin: 16px 0 8px; color: #94a3b8; }
    .empty-state p { color: #64748b; font-size: 0.9rem; }

    /* Create Form */
    .form-content { display: flex; flex-direction: column; gap: 20px; }
    .form-group { display: flex; flex-direction: column; gap: 10px; }
    .form-group label { font-weight: 500; color: #cbd5e1; font-size: 0.9rem; }
    input[type="text"], textarea { width: 100%; padding: 14px 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: #f5f5f5; font-size: 1rem; font-family: inherit; transition: all .2s; resize: none; }
    input[type="text"]:focus, textarea:focus { outline: none; border-color: #a855f7; box-shadow: 0 0 0 3px rgba(168,85,247,0.15); }
    input[type="text"]::placeholder, textarea::placeholder { color: #64748b; }

    .btn-primary { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 16px; background: linear-gradient(135deg, #a855f7, #7c3aed); border: none; border-radius: 12px; color: #fff; font-size: 1rem; font-weight: 600; cursor: pointer; transition: all .3s; }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(168,85,247,0.25); }
    .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
    .btn-primary svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2.5; }

    .success-msg { text-align: center; color: #22c55e; padding: 12px; background: rgba(34,197,94,0.1); border-radius: 8px; font-weight: 500; }
    .error-msg { text-align: center; color: #ef4444; padding: 12px; background: rgba(239,68,68,0.1); border-radius: 8px; font-weight: 500; }
  `]
})
export class SubAccountManagementComponent implements OnInit {
  subAccounts: SubAccount[] = [];
  newSubAccount: CreateSubAccountRequest = { name: '', description: '' };
  isLoading = false;
  errorMessage = '';
  successMessage = '';

  constructor(private subAccountService: SubAccountService) { }

  ngOnInit(): void {
    this.loadSubAccounts();
  }

  loadSubAccounts() {
    this.isLoading = true;
    this.subAccountService.getAll().subscribe({
      next: (data) => {
        this.subAccounts = data;
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = 'Failed to load rooms.';
        this.isLoading = false;
        console.error(err);
      }
    });
  }

  getTotalDevices(): number {
    return this.subAccounts.reduce((sum, sa) => sum + (this.getDeviceCount(sa)), 0);
  }

  getDeviceCount(room: SubAccount): number {
    return (room as any).deviceCount || 0;
  }

  getRoomEmoji(name: string): string {
    const n = name.toLowerCase();
    if (n.includes('living')) return '🛋️';
    if (n.includes('kitchen')) return '🍳';
    if (n.includes('bedroom') || n.includes('bed')) return '🛏️';
    if (n.includes('bathroom') || n.includes('bath')) return '🚿';
    if (n.includes('garage')) return '🚗';
    if (n.includes('office')) return '💼';
    if (n.includes('garden') || n.includes('outdoor')) return '🌳';
    return '🚪';
  }

  createSubAccount() {
    if (!this.newSubAccount.name) return;
    this.isLoading = true;
    this.errorMessage = '';

    this.subAccountService.create(this.newSubAccount).subscribe({
      next: (created) => {
        this.subAccounts.push(created);
        this.newSubAccount = { name: '', description: '' };
        this.successMessage = '✅ Room created successfully!';
        this.isLoading = false;
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (err) => {
        this.errorMessage = 'Failed to create room.';
        this.isLoading = false;
        console.error(err);
      }
    });
  }

  deleteSubAccount(id: string) {
    if (!confirm('Are you sure you want to delete this room?')) return;
    this.subAccountService.delete(id).subscribe({
      next: () => {
        this.subAccounts = this.subAccounts.filter(sa => sa.id !== id);
        this.successMessage = '🗑️ Room deleted.';
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (err) => {
        this.errorMessage = 'Failed to delete.';
        console.error(err);
      }
    });
  }

  assignUser(subAccountId: string) {
    const username = prompt('Enter username to assign to this room:');
    if (!username) return;
    this.subAccountService.assignUser(subAccountId, username).subscribe({
      next: () => alert('✅ User assigned successfully!'),
      error: () => alert('❌ Failed to assign user.')
    });
  }
}
