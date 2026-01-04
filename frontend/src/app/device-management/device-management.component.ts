import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DeviceService, Device } from '../services/device.service';
import { SubAccountService, SubAccount } from '../services/sub-account.service';

@Component({
  selector: 'app-device-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="management-shell">
      <!-- Header -->
      <header class="page-header">
        <div class="header-left">
          <a routerLink="/home" class="back-btn">
            <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Back
          </a>
          <div class="title-group">
            <h1>📱 Device Management</h1>
            <p class="subtitle">Claim, assign, and manage your IoT devices</p>
          </div>
        </div>
      </header>

      <!-- Stats Row -->
      <div class="stats-row">
        <div class="stat-card cyan">
          <span class="stat-icon">📱</span>
          <div class="stat-info">
            <span class="stat-value">{{devices.length}}</span>
            <span class="stat-label">Total Devices</span>
          </div>
        </div>
        <div class="stat-card green">
          <span class="stat-icon">✅</span>
          <div class="stat-info">
            <span class="stat-value">{{getActiveCount()}}</span>
            <span class="stat-label">Active</span>
          </div>
        </div>
        <div class="stat-card purple">
          <span class="stat-icon">🚪</span>
          <div class="stat-info">
            <span class="stat-value">{{subAccounts.length}}</span>
            <span class="stat-label">Rooms</span>
          </div>
        </div>
      </div>

      <!-- Main Grid -->
      <div class="content-grid">
        
        <!-- Devices List -->
        <div class="card devices-list">
          <div class="card-header">
            <h2>Your Devices</h2>
            <span class="badge-count">{{devices.length}} devices</span>
          </div>
          
          <div class="devices-grid" *ngIf="devices.length > 0; else emptyState">
            <div class="device-card" *ngFor="let device of devices" [class.active]="device.isActive">
              <div class="device-visual">
                <span class="device-emoji">{{getDeviceEmoji(device)}}</span>
                <span class="status-dot" [class.online]="device.isActive"></span>
              </div>
              <div class="device-details">
                <h3>{{device.name}}</h3>
                <p class="device-serial">SN: {{device.serialNumber}}</p>
                <div class="device-meta">
                  <span class="device-type">{{getDeviceTypeLabel(device)}}</span>
                </div>
              </div>
              <div class="device-actions">
                <select class="room-select" (change)="assignDevice(device, $event)">
                  <option value="">Assign to room...</option>
                  <option *ngFor="let room of subAccounts" [value]="room.id">{{room.name}}</option>
                  <option value="unassign">🚫 Unassign</option>
                </select>
              </div>
            </div>
          </div>
          
          <ng-template #emptyState>
            <div class="empty-state">
              <span class="empty-icon">📡</span>
              <h3>No devices yet</h3>
              <p>Claim your first device using the serial number</p>
            </div>
          </ng-template>
        </div>

        <!-- Claim Device Card -->
        <div class="card claim-device">
          <div class="card-header">
            <h2>🔗 Claim New Device</h2>
          </div>
          
          <div class="claim-illustration">
            <div class="device-icon-large">
              <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
            </div>
            <p class="claim-desc">Enter the serial number printed on your device to claim it to your account.</p>
          </div>
          
          <div class="form-content">
            <div class="form-group">
              <label>Serial Number</label>
              <div class="input-with-icon">
                <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="12" y2="16"/></svg>
                <input type="text" [(ngModel)]="claimSerial" placeholder="e.g. IOT-2024-XXXX" />
              </div>
            </div>

            <button class="btn-primary" (click)="claimDevice()" [disabled]="!claimSerial || isClaiming">
              <svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              {{isClaiming ? 'Claiming...' : 'Claim Device'}}
            </button>
            
            <div class="success-msg" *ngIf="claimSuccess">{{claimSuccess}}</div>
            <div class="error-msg" *ngIf="claimError">{{claimError}}</div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host { display: block; font-family: 'Outfit', sans-serif; min-height: 100vh; background: #0a0c12; color: #f5f5f5; }
    
    .management-shell { padding: 30px 50px; max-width: 1400px; margin: 0 auto; }
    
    /* Header */
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
    .header-left { display: flex; align-items: center; gap: 20px; }
    .back-btn { display: flex; align-items: center; gap: 8px; color: #94a3b8; text-decoration: none; padding: 10px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); transition: all .2s; }
    .back-btn:hover { color: #22d3ee; border-color: #22d3ee; }
    .back-btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2; }
    .title-group h1 { margin: 0; font-size: 1.8rem; font-weight: 700; }
    .subtitle { margin: 4px 0 0; color: #64748b; font-size: 0.95rem; }

    /* Stats */
    .stats-row { display: flex; gap: 20px; margin-bottom: 30px; flex-wrap: wrap; }
    .stat-card { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-radius: 16px; flex: 1; min-width: 180px; max-width: 280px; }
    .stat-card.cyan { background: linear-gradient(135deg, rgba(34,211,238,0.12), rgba(56,189,248,0.06)); border: 1px solid rgba(34,211,238,0.25); }
    .stat-card.green { background: linear-gradient(135deg, rgba(34,197,94,0.12), rgba(22,163,74,0.06)); border: 1px solid rgba(34,197,94,0.25); }
    .stat-card.purple { background: linear-gradient(135deg, rgba(168,85,247,0.12), rgba(139,92,246,0.06)); border: 1px solid rgba(168,85,247,0.25); }
    .stat-icon { font-size: 2rem; }
    .stat-info { display: flex; flex-direction: column; }
    .stat-value { font-size: 1.6rem; font-weight: 700; }
    .stat-card.cyan .stat-value { color: #22d3ee; }
    .stat-card.green .stat-value { color: #22c55e; }
    .stat-card.purple .stat-value { color: #a855f7; }
    .stat-label { font-size: 0.85rem; color: #94a3b8; }

    /* Cards */
    .content-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 30px; }
    @media(max-width: 1000px) { .content-grid { grid-template-columns: 1fr; } }
    
    .card { background: linear-gradient(135deg, rgba(15,23,42,0.9), rgba(30,41,59,0.7)); border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 28px; backdrop-filter: blur(10px); }
    .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .card-header h2 { margin: 0; font-size: 1.25rem; font-weight: 600; }
    .badge-count { background: rgba(34,211,238,0.15); color: #22d3ee; padding: 6px 12px; border-radius: 20px; font-size: 0.85rem; font-weight: 500; }

    /* Devices Grid */
    .devices-grid { display: flex; flex-direction: column; gap: 14px; max-height: 500px; overflow-y: auto; }
    .device-card { display: flex; align-items: center; gap: 18px; padding: 20px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; transition: all .25s; }
    .device-card:hover { background: rgba(255,255,255,0.06); border-color: rgba(34,211,238,0.3); }
    .device-card.active { border-left: 3px solid #22c55e; }
    .device-visual { position: relative; width: 56px; height: 56px; background: linear-gradient(135deg, rgba(34,211,238,0.15), rgba(56,189,248,0.08)); border-radius: 14px; display: grid; place-items: center; }
    .device-emoji { font-size: 1.8rem; }
    .status-dot { position: absolute; bottom: 4px; right: 4px; width: 12px; height: 12px; border-radius: 50%; background: #64748b; border: 2px solid #0f172a; }
    .status-dot.online { background: #22c55e; box-shadow: 0 0 8px #22c55e; }
    .device-details { flex: 1; }
    .device-details h3 { margin: 0 0 4px; font-size: 1.1rem; font-weight: 600; }
    .device-serial { margin: 0; font-size: 0.8rem; color: #64748b; font-family: monospace; }
    .device-meta { margin-top: 8px; }
    .device-type { font-size: 0.8rem; color: #22d3ee; background: rgba(34,211,238,0.1); padding: 4px 10px; border-radius: 6px; }
    
    .device-actions { }
    .room-select { padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: #e2e8f0; font-size: 0.9rem; cursor: pointer; min-width: 150px; }
    .room-select:focus { outline: none; border-color: #22d3ee; }

    .empty-state { text-align: center; padding: 40px; }
    .empty-icon { font-size: 3rem; opacity: 0.5; }
    .empty-state h3 { margin: 16px 0 8px; color: #94a3b8; }
    .empty-state p { color: #64748b; font-size: 0.9rem; }

    /* Claim Card */
    .claim-illustration { text-align: center; margin-bottom: 24px; }
    .device-icon-large { width: 80px; height: 80px; margin: 0 auto 16px; background: linear-gradient(135deg, rgba(34,211,238,0.15), rgba(56,189,248,0.08)); border-radius: 20px; display: grid; place-items: center; }
    .device-icon-large svg { width: 40px; height: 40px; stroke: #22d3ee; fill: none; stroke-width: 1.5; }
    .claim-desc { color: #94a3b8; font-size: 0.9rem; max-width: 280px; margin: 0 auto; }

    /* Form */
    .form-content { display: flex; flex-direction: column; gap: 20px; }
    .form-group { display: flex; flex-direction: column; gap: 10px; }
    .form-group label { font-weight: 500; color: #cbd5e1; font-size: 0.9rem; }
    .input-with-icon { position: relative; }
    .input-with-icon svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; stroke: #64748b; fill: none; stroke-width: 2; }
    .input-with-icon input { width: 100%; padding: 14px 18px 14px 48px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: #f5f5f5; font-size: 1rem; font-family: monospace; transition: all .2s; }
    .input-with-icon input:focus { outline: none; border-color: #22d3ee; box-shadow: 0 0 0 3px rgba(34,211,238,0.15); }
    .input-with-icon input::placeholder { color: #64748b; font-family: 'Outfit', sans-serif; }

    .btn-primary { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 16px; background: linear-gradient(135deg, #22d3ee, #0891b2); border: none; border-radius: 12px; color: #0f172a; font-size: 1rem; font-weight: 600; cursor: pointer; transition: all .3s; }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(34,211,238,0.25); }
    .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
    .btn-primary svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2.5; }

    .success-msg { text-align: center; color: #22c55e; padding: 12px; background: rgba(34,197,94,0.1); border-radius: 8px; font-weight: 500; }
    .error-msg { text-align: center; color: #ef4444; padding: 12px; background: rgba(239,68,68,0.1); border-radius: 8px; font-weight: 500; }
  `]
})
export class DeviceManagementComponent implements OnInit {
  devices: Device[] = [];
  subAccounts: SubAccount[] = [];
  claimSerial = '';
  isClaiming = false;
  claimError = '';
  claimSuccess = '';
  isLoading = false;

  constructor(
    private deviceService: DeviceService,
    private subAccountService: SubAccountService
  ) { }

  ngOnInit(): void {
    this.loadData();
  }

  loadData() {
    this.isLoading = true;
    this.deviceService.getMyDevices().subscribe({
      next: (data) => {
        this.devices = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load devices', err);
        this.isLoading = false;
      }
    });

    this.subAccountService.getAll().subscribe({
      next: (data) => this.subAccounts = data,
      error: (err) => console.error('Failed to load rooms', err)
    });
  }

  getActiveCount(): number {
    return this.devices.filter(d => d.isActive).length;
  }

  getDeviceEmoji(device: Device): string {
    const name = device.name.toLowerCase();
    if (name.includes('light')) return '💡';
    if (name.includes('temp') || name.includes('sensor')) return '🌡️';
    if (name.includes('door') || name.includes('lock')) return '🚪';
    if (name.includes('camera') || name.includes('cam')) return '📹';
    if (name.includes('switch')) return '🔌';
    if (name.includes('motion')) return '👁️';
    return '📱';
  }

  getDeviceTypeLabel(device: Device): string {
    // Handle both string and enum types
    const type = String(device.type || 'Unknown');
    if (type.includes('Actuator') || type === '1') return '🎮 Actuator';
    if (type.includes('Sensor') || type === '0') return '📊 Sensor';
    return '📱 Device';
  }

  claimDevice() {
    if (!this.claimSerial) return;
    this.isClaiming = true;
    this.claimError = '';
    this.claimSuccess = '';

    this.deviceService.claimDevice(this.claimSerial).subscribe({
      next: () => {
        this.claimSuccess = '✅ Device claimed successfully!';
        this.isClaiming = false;
        this.claimSerial = '';
        this.loadData();
        setTimeout(() => this.claimSuccess = '', 3000);
      },
      error: () => {
        this.claimError = '❌ Failed to claim. Invalid serial or already taken.';
        this.isClaiming = false;
      }
    });
  }

  assignDevice(device: Device, event: any) {
    const roomId = event.target.value;
    if (!roomId) return;

    if (roomId === 'unassign') {
      this.deviceService.unassignDevice(device.id).subscribe({
        next: () => this.loadData(),
        error: (err) => console.error(err)
      });
      return;
    }

    this.deviceService.assignDevice(device.id, roomId).subscribe({
      next: () => {
        alert(`✅ ${device.name} assigned successfully!`);
        this.loadData();
      },
      error: () => alert('❌ Failed to assign device.')
    });
  }
}
