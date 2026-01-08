import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DeviceService, Device } from '../services/device.service';
import { SubAccountService, SubAccount } from '../services/sub-account.service';

@Component({
  selector: 'app-device-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="management-shell">
      <!-- Header -->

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
        
        <!-- Unassigned Devices -->
        <div class="card unassigned-list" [class.highlight]="unassignedDevices.length > 0">
          <div class="card-header">
            <h2>⚠️ Unassigned Devices</h2>
            <span class="badge-count warning">{{unassignedDevices.length}} pending</span>
          </div>
          
          <div class="devices-grid" *ngIf="unassignedDevices.length > 0; else noUnassigned">
            <div class="device-card warning" *ngFor="let device of unassignedDevices">
              <div class="device-visual">
                <span class="device-emoji">{{getDeviceEmoji(device)}}</span>
                <span class="status-dot" [class.online]="device.isActive"></span>
              </div>
              <div class="device-details">
                <h3>{{device.name}} <button class="rename-btn" (click)="startEdit(device)">✏️</button></h3>
                <p class="device-serial">SN: {{device.serialNumber}}</p>
                <div class="device-meta">
                  <span class="device-type">{{getDeviceTypeLabel(device)}}</span>
                </div>
              </div>
              <div class="device-actions">
                <select class="room-select highlight" (change)="assignDevice(device, $event)">
                  <option value="" selected disabled>Select Room...</option>
                  <option *ngFor="let room of subAccounts" [value]="room.id">{{room.name}}</option>
                </select>
              </div>
            </div>
          </div>

          <ng-template #noUnassigned>
             <div class="empty-state">
              <span class="empty-icon">✨</span>
              <h3>All set!</h3>
              <p>All discovered devices have been assigned to rooms.</p>
            </div>
          </ng-template>
        </div>

        <!-- Assigned Devices -->
        <div class="card assigned-list">
          <div class="card-header">
            <h2>✅ Assigned Devices</h2>
            <span class="badge-count success">{{assignedDevices.length}} active</span>
          </div>
          
          <div class="devices-grid" *ngIf="assignedDevices.length > 0; else noAssigned">
            <div class="device-card" *ngFor="let device of assignedDevices" [class.active]="device.isActive">
              <div class="device-visual">
                <span class="device-emoji">{{getDeviceEmoji(device)}}</span>
                <span class="status-dot" [class.online]="device.isActive"></span>
              </div>
              <div class="device-details">
                <h3>{{device.name}} <button class="rename-btn" (click)="startEdit(device)">✏️</button></h3>
                <p class="device-serial">Room: <strong>{{getRoomName(device.subAccountId)}}</strong></p>
                <div class="device-meta">
                   <span class="device-serial">SN: {{device.serialNumber}}</span>
                </div>
              </div>
              <div class="device-actions">
                <select class="room-select" (change)="assignDevice(device, $event)">
                  <option [value]="device.subAccountId" selected disabled>Change Room...</option>
                  <option *ngFor="let room of subAccounts" [value]="room.id">{{room.name}}</option>
                  <option value="unassign">🚫 Unassign</option>
                </select>
              </div>
            </div>
          </div>
           <ng-template #noAssigned>
            <div class="empty-state">
              <span class="empty-icon">📡</span>
              <h3>No assigned devices</h3>
              <p>Assign devices from the list above to see them here.</p>
            </div>
          </ng-template>
        </div>
      </div>

      <!-- Edit Modal -->
      <div class="modal-overlay" *ngIf="editDevice" (click)="cancelEdit()">
        <div class="rename-modal" (click)="$event.stopPropagation()">
          <h3>✏️ Edit Device</h3>
          <p class="modal-hint">Update device name and sensor type</p>
          
          <div class="form-group" style="margin-bottom: 20px;">
            <label>Friendly Name</label>
            <input type="text" [(ngModel)]="newName" placeholder="e.g. Kitchen Temperature" class="rename-input" autofocus>
          </div>

          <div class="form-group" *ngIf="editDevice.type === 0">
            <label>Sensor Type</label>
            <select class="rename-input" [(ngModel)]="selectedSensorType">
              <option value="" disabled>Select Type...</option>
              <option *ngFor="let t of sensorTypes" [value]="t">{{t}}</option>
            </select>
          </div>

          <div class="modal-actions">
            <button class="btn-cancel" (click)="cancelEdit()">Cancel</button>
            <button class="btn-save" (click)="saveEdit()" [disabled]="!newName.trim()">Save</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host { display: block; font-family: 'Outfit', sans-serif; min-height: 100vh; background: var(--bg-base); color: var(--text-primary); }
    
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
      background: rgba(34, 211, 238, 0.8);
    }
    
    /* Header */
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .header-left { display: flex; align-items: center; gap: 20px; }
    .back-btn { display: flex; align-items: center; gap: 8px; color: var(--text-secondary); text-decoration: none; padding: 10px 16px; border-radius: 12px; background: var(--bg-surface-2); border: 1px solid var(--border-subtle); transition: all .2s; }
    .back-btn:hover { color: #22d3ee; border-color: #22d3ee; }
    .back-btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2; }
    .title-group h1 { margin: 0; font-size: 1.8rem; font-weight: 700; }
    .subtitle { margin: 4px 0 0; color: var(--text-tertiary); font-size: 0.95rem; }

    /* Stats */
    .stats-row { display: flex; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    .stat-card { display: flex; align-items: center; gap: 14px; padding: 16px 24px; border-radius: 14px; flex: 1; min-width: 160px; max-width: 260px; }
    .stat-card.cyan { background: linear-gradient(135deg, rgba(34,211,238,0.12), rgba(56,189,248,0.06)); border: 1px solid rgba(34,211,238,0.25); }
    .stat-card.green { background: linear-gradient(135deg, rgba(34,197,94,0.12), rgba(22,163,74,0.06)); border: 1px solid rgba(34,197,94,0.25); }
    .stat-card.purple { background: linear-gradient(135deg, rgba(168,85,247,0.12), rgba(139,92,246,0.06)); border: 1px solid rgba(168,85,247,0.25); }
    .stat-icon { font-size: 1.8rem; }
    .stat-info { display: flex; flex-direction: column; }
    .stat-value { font-size: 1.5rem; font-weight: 700; }
    .stat-card.cyan .stat-value { color: #22d3ee; }
    .stat-card.green .stat-value { color: #22c55e; }
    .stat-card.purple .stat-value { color: #a855f7; }
    .stat-label { font-size: 0.85rem; color: #94a3b8; }

    /* Cards */
    .content-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 24px; }
    @media(max-width: 1000px) { .content-grid { grid-template-columns: 1fr; } }
    
    .card { background: var(--bg-surface-1); border: 1px solid var(--border-subtle); border-radius: 20px; padding: 28px; backdrop-filter: var(--glass-blur); box-shadow: var(--shadow-md); }
    .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--border-subtle); }
    .card-header h2 { margin: 0; font-size: 1.25rem; font-weight: 600; }
    .badge-count { background: rgba(34,211,238,0.15); color: #22d3ee; padding: 6px 12px; border-radius: 20px; font-size: 0.85rem; font-weight: 500; }

    /* Devices Grid */
    .devices-grid { display: flex; flex-direction: column; gap: 14px; max-height: 500px; overflow-y: auto; }
    .device-card { display: flex; align-items: center; gap: 18px; padding: 20px; background: var(--bg-surface-2); border: 1px solid var(--border-subtle); border-radius: 14px; transition: all .25s; }
    .device-card:hover { background: var(--bg-surface-3); border-color: var(--primary); }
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
    .room-select { padding: 10px 14px; border-radius: 10px; border: 1px solid var(--border-subtle); background: var(--bg-surface-3); color: var(--text-primary); font-size: 0.9rem; cursor: pointer; min-width: 150px; }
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
    .input-with-icon input { width: 100%; padding: 14px 18px 14px 48px; border-radius: 12px; border: 1px solid var(--border-subtle); background: var(--bg-surface-2); color: var(--text-primary); font-size: 1rem; font-family: monospace; transition: all .2s; }
    .input-with-icon input:focus { outline: none; border-color: #22d3ee; box-shadow: 0 0 0 3px rgba(34,211,238,0.15); }
    .input-with-icon input::placeholder { color: #64748b; font-family: 'Outfit', sans-serif; }

    .btn-primary { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 16px; background: linear-gradient(135deg, #22d3ee, #0891b2); border: none; border-radius: 12px; color: #0f172a; font-size: 1rem; font-weight: 600; cursor: pointer; transition: all .3s; }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(34,211,238,0.25); }
    .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
    .btn-primary svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2.5; }

    .success-msg { text-align: center; color: #22c55e; padding: 12px; background: rgba(34,197,94,0.1); border-radius: 8px; font-weight: 500; }
    .error-msg { text-align: center; color: #ef4444; padding: 12px; background: rgba(239,68,68,0.1); border-radius: 8px; font-weight: 500; }

    /* Rename Button */
    .rename-btn { background: none; border: none; cursor: pointer; opacity: 0.5; transition: opacity .2s; margin-left: 8px; font-size: 0.9rem; }
    .rename-btn:hover { opacity: 1; }

    /* Modal */
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); backdrop-filter: var(--glass-blur); z-index: 1000; display: flex; align-items: center; justify-content: center; }
    .rename-modal { background: var(--bg-surface-1); border: 1px solid var(--border-subtle); border-radius: 20px; padding: 30px; width: 400px; max-width: 90vw; color: var(--text-primary); box-shadow: var(--shadow-lg); }
    .rename-modal h3 { margin: 0 0 8px; font-size: 1.3rem; }
    .modal-hint { color: var(--text-secondary); font-size: 0.9rem; margin: 0 0 20px; }
    .rename-input { width: 100%; padding: 14px 18px; border-radius: 12px; border: 1px solid var(--border-subtle); background: var(--bg-surface-2); color: var(--text-primary); font-size: 1rem; }
    .rename-input:focus { outline: none; border-color: var(--primary); }
    .modal-actions { display: flex; gap: 12px; margin-top: 24px; justify-content: flex-end; }
    .modal-actions .btn-cancel { background: transparent; border: 1px solid var(--border-subtle); color: var(--text-secondary); padding: 10px 20px; border-radius: 10px; cursor: pointer; }
    .modal-actions .btn-save { background: linear-gradient(135deg, #22d3ee, #0891b2); border: none; color: #0f172a; padding: 10px 24px; border-radius: 10px; font-weight: 600; cursor: pointer; }
    .modal-actions .btn-save:disabled { opacity: 0.4; cursor: not-allowed; }
  `]
})
export class DeviceManagementComponent implements OnInit {
  devices: Device[] = [];
  subAccounts: SubAccount[] = [];
  isLoading = false;

  // Edit functionality
  editDevice: Device | null = null;
  newName = '';
  selectedSensorType = '';
  sensorTypes = ['Motion', 'Heat', 'Humidity', 'Light', 'Smoke'];

  constructor(
    private deviceService: DeviceService,
    private subAccountService: SubAccountService
  ) { }

  ngOnInit(): void {
    this.loadData();
  }

  loadData() {
    this.isLoading = true;

    // ForkJoin isn't imported, so chaining manually for simplicity or using promise.all
    // Let's settle for sequential or parallel independent calls.

    // 1. Get My Devices (Assigned/Claimed)
    this.deviceService.getMyDevices().subscribe({
      next: (myDevices) => {
        // 2. Get Inventory (Unclaimed)
        this.deviceService.getInventory().subscribe({
          next: (unclaimed) => {
            // Mark unclaimed devices
            const taggedUnclaimed = unclaimed.map(d => ({ ...d, isUnclaimed: true }));
            // Merge
            this.devices = [...myDevices, ...taggedUnclaimed] as any[]; // Cast to any to accept custom prop if needed
            this.isLoading = false;
          },
          error: () => {
            // If inventory fails (e.g. permission), just show my devices
            this.devices = myDevices;
            this.isLoading = false;
          }
        });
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

  get unassignedDevices(): any[] {
    // Unassigned = No SubAccount (includes both Unclaimed and Claimed-but-no-room)
    return this.devices.filter(d => !d.subAccountId);
  }

  get assignedDevices(): Device[] {
    return this.devices.filter(d => !!d.subAccountId);
  }

  getActiveCount(): number {
    return this.devices.filter(d => d.isActive).length;
  }

  getDeviceEmoji(device: Device): string {
    if (device.sensorType) {
      const st = device.sensorType.toLowerCase();
      if (st.includes('motion')) return '👁️';
      if (st.includes('heat')) return '🌡️';
      if (st.includes('temp')) return '🌡️';
      if (st.includes('humidity')) return '💧';
      if (st.includes('light')) return '☀️';
      if (st.includes('smoke') || st.includes('co2')) return '☁️';
    }

    const name = device.name.toLowerCase();
    if (name.includes('light')) return '💡';
    if (name.includes('temp') || name.includes('sensor')) return '🌡️';
    if (name.includes('door') || name.includes('lock')) return '🚪';
    if (name.includes('camera') || name.includes('cam')) return '📹';
    if (name.includes('switch')) return '🔌';
    if (name.includes('motion')) return '👁️';
    if (name.includes('smoke') || name.includes('co2')) return '☁️';
    if (name.includes('curtain')) return '🌗';
    if (name.includes('window')) return '🪟';
    if (name.includes('water')) return '💧';
    return '🔌'; // Default to plug instead of phone
  }

  getDeviceTypeLabel(device: Device): string {
    if (device.sensorType) return `📊 ${device.sensorType}`;
    // Handle both string and enum types
    const type = String(device.type || 'Unknown');
    if (type.includes('Actuator') || type === '1') return '🎮 Actuator';
    if (type.includes('Sensor') || type === '0') return '📊 Sensor';
    return '📱 Device';
  }

  getRoomName(subAccountId: string | undefined): string {
    if (!subAccountId) return 'Unassigned';
    return this.subAccounts.find(r => r.id === subAccountId)?.name || 'Unknown Room';
  }

  assignDevice(device: any, event: any) {
    const roomId = event.target.value;
    if (!roomId) return;

    if (roomId === 'unassign') {
      this.deviceService.unassignDevice(device.id).subscribe({
        next: () => this.loadData(),
        error: (err) => console.error(err)
      });
      return;
    }

    // Check if device needs claiming first
    if (device.isUnclaimed) {
      if (!confirm(`Do you want to claim and assign '${device.name}'?`)) return;

      // 1. Claim
      this.deviceService.claimDevice(device.serialNumber).subscribe({
        next: () => {
          // 2. Assign (using the ID, assuming ID doesn't change on claim, which is true for this backend)
          this.performAssign(device.id, roomId);
        },
        error: (err) => {
          console.error(err);
          alert('❌ Failed to claim device.');
        }
      });
    } else {
      this.performAssign(device.id, roomId);
    }
  }

  private performAssign(deviceId: string, roomId: string) {
    this.deviceService.assignDevice(deviceId, roomId).subscribe({
      next: () => {
        this.loadData();
      },
      error: () => alert('❌ Failed to assign device.')
    });
  }

  startEdit(device: Device) {
    this.editDevice = device;
    this.newName = device.name;
    this.selectedSensorType = device.sensorType || '';
  }

  cancelEdit() {
    this.editDevice = null;
    this.newName = '';
    this.selectedSensorType = '';
  }

  saveEdit() {
    if (!this.editDevice || !this.newName.trim()) return;

    // 1. Rename
    this.deviceService.renameDevice(this.editDevice.id, this.newName).subscribe({
      next: () => {
        // 2. Update Sensor Type if changed and it's a sensor
        if (this.editDevice!.type === 0) {
          this.deviceService.updateSensorType(this.editDevice!.id, this.selectedSensorType).subscribe({
            next: () => {
              this.loadData();
              this.cancelEdit();
            },
            error: (err) => {
              console.error('Type update failed', err);
              this.loadData(); // Still refresh rename
              this.cancelEdit();
            }
          });
        } else {
          this.loadData();
          this.cancelEdit();
        }
      },
      error: (err) => console.error('Rename failed', err)
    });
  }
}
