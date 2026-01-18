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
      <div class="bg-layer"></div>
      <div class="glass-overlay"></div>
      
      <!-- Header -->

      <!-- Stats Row -->
      <!-- Stats Row -->
      <div class="stats-row">
        <div class="stat-card cyan">
          <svg class="stat-svg" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z M12 12h.01 M12 6v12" /></svg>
          <div class="stat-info">
            <span class="stat-value">{{devices.length}}</span>
            <span class="stat-label">Total Devices</span>
          </div>
        </div>
        <div class="stat-card green">
          <svg class="stat-svg" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /></svg>
          <div class="stat-info">
            <span class="stat-value">{{getActiveCount()}}</span>
            <span class="stat-label">Active</span>
          </div>
        </div>
        <div class="stat-card purple">
          <svg class="stat-svg" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5m-4 0h4" /></svg>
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
              <div class="device-visual" [style.background]="getDeviceBgColor(device)">
                <svg viewBox="0 0 24 24" class="device-svg-icon" [style.stroke]="getDeviceColor(device)">
                   <path [attr.d]="getDeviceIconPath(device)" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" fill="none"/>
                </svg>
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
              <div class="device-visual" [style.background]="getDeviceBgColor(device)">
                <svg viewBox="0 0 24 24" class="device-svg-icon" [style.stroke]="getDeviceColor(device)">
                   <path [attr.d]="getDeviceIconPath(device)" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" fill="none"/>
                </svg>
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
            <label>Device Name</label>
            <input type="text" [(ngModel)]="newName" placeholder="e.g. Kitchen Temperature" class="rename-input" autofocus>
          </div>

          <div class="form-group" style="margin-bottom: 20px;" *ngIf="editDevice.type === 0 || editDevice.type === 'Sensor'">
            <label>Sensor Type</label>
            <select class="rename-input" [(ngModel)]="selectedSensorType">
              <option value="">None</option>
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
    
    :host { 
      display: block; 
      font-family: 'Outfit', sans-serif; 
      min-height: 100vh; 
      color: var(--text-primary);
      position: relative;
      overflow: hidden;
    }

    /* GLOBAL BACKGROUND LAYERS */
    .bg-layer {
      position: fixed;
      inset: 0;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      z-index: -2;
      transition: opacity 0.3s ease;
    }

    /* Dark theme background */
    :host[data-theme="dark"] .bg-layer {
      background-image: url('/assets/backgrounds/security.png');
    }

    /* Light theme background */
    :host[data-theme="light"] .bg-layer {
      background-image: url('/assets/backgrounds/light.png');
    }

    .glass-overlay {
      position: fixed;
      inset: 0;
      z-index: -1;
      transition: background 0.3s ease, backdrop-filter 0.3s ease;
    }

    /* Dark theme overlay */
    :host[data-theme="dark"] .glass-overlay {
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(10px);
    }

    /* Light theme overlay */
    :host[data-theme="light"] .glass-overlay {
      background: rgba(255, 255, 255, 0.75);
      backdrop-filter: blur(10px);
    }
    
    .management-shell { 
      padding: 24px 30px; 
      max-width: 1800px; 
      margin: 0 auto; 
      height: calc(100vh - 180px); /* Significantly reduced height to clear bottom waves */
      overflow: hidden; 
      display: flex;
      flex-direction: column;
    }

    /* Scrollbars handled inside grids now */
    
    /* Header */
    .page-header { flex-shrink: 0; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    
    /* Stats */
    .stats-row { flex-shrink: 0; display: flex; gap: 20px; margin-bottom: 24px; flex-wrap: wrap; }
    
    .stat-card { 
      display: flex; 
      align-items: center; 
      gap: 16px; 
      padding: 16px 24px; 
      border-radius: 20px; 
      background: rgba(15, 23, 42, 0.6); 
      backdrop-filter: blur(16px); 
      border: 1px solid rgba(255, 255, 255, 0.15); 
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2); 
      min-width: 180px;
    }
    
    .stat-svg { width: 32px; height: 32px; stroke-width: 1.5; filter: drop-shadow(0 0 8px rgba(255,255,255,0.3)); }
    .stat-card.cyan .stat-svg { color: #22d3ee; }
    .stat-card.green .stat-svg { color: #4ade80; }
    .stat-card.purple .stat-svg { color: #c084fc; }

    .stat-info { display: flex; flex-direction: column; justify-content: center; }
    .stat-value { font-size: 1.6rem; font-weight: 700; line-height: 1.1; }
    .stat-label { font-size: 0.85rem; color: rgba(255, 255, 255, 0.8); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }

    /* Cards Layout matching wideness */
    .content-grid { 
      display: grid; 
      grid-template-columns: 1fr 1fr; /* Equal width for better horizontal spread */
      gap: 30px; 
      flex: 1; 
      min-height: 0; /* Allow grid to shrink */
    }
    
    @media(max-width: 1200px) { .content-grid { grid-template-columns: 1fr; } }

    /* Base Card Style */
    .card { 
      border-radius: 24px; 
      padding: 24px; 
      backdrop-filter: blur(20px); 
      -webkit-backdrop-filter: blur(20px);
      box-shadow: 0 10px 30px rgba(0,0,0,0.2); 
      border: 1px solid rgba(255,255,255,0.05);
      transition: all 0.3s ease;
      display: flex;
      flex-direction: column;
      max-height: 100%; /* Fill grid cell */
    }

    /* Unassigned List Specifics */
    .card.unassigned-list {
      background: linear-gradient(160deg, rgba(20, 20, 25, 0.85) 0%, rgba(45, 25, 20, 0.8) 100%);
      border: 1px solid rgba(251, 146, 60, 0.15);
      box-shadow: 0 0 40px rgba(251, 146, 60, 0.05);
    }
    .card.unassigned-list .card-header h2 { color: #fbbf24; text-shadow: 0 0 20px rgba(251, 191, 36, 0.2); }

    /* Assigned List Specifics */
    .card.assigned-list {
      background: linear-gradient(160deg, rgba(15, 23, 42, 0.85) 0%, rgba(15, 30, 50, 0.8) 100%);
      border: 1px solid rgba(34, 211, 238, 0.15);
      box-shadow: 0 0 40px rgba(34, 211, 238, 0.05);
    }
    .card.assigned-list .card-header h2 { color: #22d3ee; text-shadow: 0 0 20px rgba(34, 211, 238, 0.2); }

    .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .card-header h2 { margin: 0; font-size: 1.4rem; font-weight: 700; letter-spacing: 0.5px; }
    .badge-count { background: rgba(255,255,255,0.1); color: #fff; padding: 6px 14px; border-radius: 20px; font-size: 0.85rem; font-weight: 600; }
    
    .badge-count.warning { background: rgba(251, 146, 60, 0.2); color: #fbbf24; border: 1px solid rgba(251, 146, 60, 0.3); }
    .badge-count.success { background: rgba(34, 211, 238, 0.2); color: #22d3ee; border: 1px solid rgba(34, 211, 238, 0.3); }

    /* Devices Grid */
    /* Devices Grid */
    .devices-grid { 
      display: flex; 
      flex-direction: column; 
      gap: 12px; 
      overflow-y: auto; 
      padding-right: 6px; 
      max-height: 42vh; /* Reduced to ~42% of viewport height */
      min-height: 100px; /* Ensure at least some height */
    }
    
    /* Grid Scrollbar */
    .devices-grid::-webkit-scrollbar { width: 6px; }
    .devices-grid::-webkit-scrollbar-track { background: rgba(0,0,0,0.1); border-radius: 4px; }
    .devices-grid::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 4px; }
    .devices-grid::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.25); }
    
    /* Device Card */
    .device-card { 
      display: flex; align-items: center; gap: 20px; 
      padding: 18px 24px; 
      background: rgba(255, 255, 255, 0.03); 
      border: 1px solid rgba(255, 255, 255, 0.05); 
      border-radius: 18px; 
      transition: all .3s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
    }
    
    .device-card:hover { 
      background: rgba(255, 255, 255, 0.06); 
      border-color: rgba(255, 255, 255, 0.15); 
      transform: translateY(-2px) scale(1.01);
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
    }
    
    .device-card.active { border-left: none; }
    .device-card.active::before {
      content: '';
      position: absolute; left: 0; top: 15%; bottom: 15%; width: 4px;
      background: #22c55e; border-radius: 0 4px 4px 0;
      box-shadow: 0 0 12px #22c55e;
    }
    .device-visual { position: relative; width: 56px; height: 56px; border-radius: 14px; display: grid; place-items: center; transition: all .2s; border: 1px solid rgba(255,255,255,0.1); box-shadow: inset 0 0 10px rgba(255,255,255,0.05); }
    .device-svg-icon { width: 30px; height: 30px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3)); }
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

    /* --- LIGHT MODE ARTISTIC OVERHAUL - EYE COMFORT & BADGE REFINEMENT --- */
    :host-context([data-theme='light']) .management-shell { color: #0f172a; }
    
    :host-context([data-theme='light']) .stat-card {
      background: rgba(226, 232, 240, 0.6) !important;
      border: 1px solid rgba(255, 255, 255, 0.7);
      box-shadow: 0 8px 32px rgba(37, 99, 235, 0.08);
      color: #0f172a;
    }
    :host-context([data-theme='light']) .stat-label { color: #475569; font-weight: 700; }
    
    /* Soft Arctic Glass for Lists - Broken Whiteness */
    :host-context([data-theme='light']) .card.unassigned-list,
    :host-context([data-theme='light']) .card.assigned-list {
      background: rgba(226, 232, 240, 0.45) !important;
      backdrop-filter: blur(40px) saturate(160%);
      -webkit-backdrop-filter: blur(40px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.6);
      box-shadow: 0 15px 50px rgba(0, 0, 0, 0.03);
    }
    
    :host-context([data-theme='light']) .card.unassigned-list .card-header h2 { 
      color: #0f172a !important; 
      font-weight: 850;
      text-shadow: none;
    }
    :host-context([data-theme='light']) .card.assigned-list .card-header h2 { 
      color: #0f172a !important; 
      font-weight: 850;
      text-shadow: none;
    }
    
    :host-context([data-theme='light']) .device-card {
      background: rgba(255, 255, 255, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.02);
    }
    
    :host-context([data-theme='light']) .device-details h3 { color: #0f172a; font-weight: 800; }
    :host-context([data-theme='light']) .device-serial { color: #475569; font-weight: 600; }
    :host-context([data-theme='light']) .device-details strong { color: #1e40af; font-weight: 750; }
    
    /* Badge Visibility Boost */
    :host-context([data-theme='light']) .badge-count.warning { 
      background: #f59e0b !important; /* Vibrant Amber */
      color: #ffffff !important; 
      border: none;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    :host-context([data-theme='light']) .badge-count.success { 
      background: #10b981 !important; /* Vibrant Emerald */
      color: #ffffff !important; 
      border: none;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    :host-context([data-theme='light']) .room-select {
      background: #ffffff;
      border: 1.5px solid #e2e8f0;
      color: #0f172a;
      font-weight: 700;
    }
    :host-context([data-theme='light']) .room-select:hover { border-color: #2563eb; }
    
    :host-context([data-theme='light']) .room-select.highlight {
      background: #eff6ff;
      border-color: #3b82f6;
      color: #1e40af;
    }
    
    :host-context([data-theme='light']) .empty-state h3 { color: #475569; font-weight: 750; }
    
    /* Device Visual Contrast */
    :host-context([data-theme='light']) .device-visual {
       background: #ffffff !important;
       border: 1.5px solid #f1f5f9;
       box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
    }

    /* Modal Styling Comfort */
    :host-context([data-theme='light']) .rename-modal {
      background: #f8fafc;
      border: none;
      box-shadow: 0 30px 100px rgba(0, 0, 0, 0.15);
      color: #0f172a;
    }
    :host-context([data-theme='light']) .modal-hint { color: #475569; font-weight: 600; }
    :host-context([data-theme='light']) .rename-input {
      background: #ffffff;
      border-color: #e2e8f0;
      color: #0f172a;
      font-weight: 600;
    }
    :host-context([data-theme='light']) .form-group label { color: #334155; font-weight: 750; }

    /* Modal Overlay */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(8px);
      display: grid;
      place-items: center;
      z-index: 1000;
      animation: fadeIn 0.2s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    /* Rename Modal */
    .rename-modal {
      background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 24px;
      padding: 32px;
      max-width: 480px;
      width: 90%;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
      animation: slideUp 0.3s ease;
    }

    @keyframes slideUp {
      from { transform: translateY(20px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    .rename-modal h3 {
      margin: 0 0 8px;
      font-size: 1.5rem;
      font-weight: 700;
      color: #fff;
    }

    .modal-hint {
      color: #94a3b8;
      font-size: 0.9rem;
      margin-bottom: 24px;
    }

    .rename-input {
      width: 100%;
      padding: 14px 18px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.05);
      color: #fff;
      font-size: 1rem;
      transition: all 0.2s;
    }

    .rename-input:focus {
      outline: none;
      border-color: #22d3ee;
      box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.15);
    }

    select.rename-input {
      background: rgba(34, 211, 238, 0.1);
      border-color: rgba(34, 211, 238, 0.3);
      cursor: pointer;
    }

    select.rename-input:hover {
      background: rgba(34, 211, 238, 0.15);
      border-color: rgba(34, 211, 238, 0.5);
    }

    select.rename-input option {
      background: #1e293b;
      color: #fff;
    }

    .modal-actions {
      display: flex;
      gap: 12px;
      margin-top: 24px;
    }

    .btn-cancel, .btn-save {
      flex: 1;
      padding: 12px;
      border-radius: 12px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      border: none;
    }

    .btn-cancel {
      background: rgba(255, 255, 255, 0.05);
      color: #94a3b8;
    }

    .btn-cancel:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }

    .btn-save {
      background: linear-gradient(135deg, #22d3ee, #0891b2);
      color: #0f172a;
    }

    .btn-save:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(34, 211, 238, 0.3);
    }

    .btn-save:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      transform: none;
    }

    /* Rename Button */
    .rename-btn { background: none; border: none; cursor: pointer; opacity: 0.5; transition: opacity .2s; margin-left: 8px; font-size: 0.9rem; }
    .rename-btn:hover { opacity: 1; }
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
      error: () => {
        this.isLoading = false;
      }
    });

    this.subAccountService.getAll().subscribe({
      next: (data) => this.subAccounts = data,
      error: () => { /* Failed to load rooms */ }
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

  getDeviceIconPath(device: Device): string {
    const name = (device.name || '').toLowerCase();
    const type = (device.sensorType || '').toLowerCase();

    // Light / Bulb
    if (name.includes('light') || type.includes('light'))
      return 'M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z M9 21h6';

    // Thermometer / Heat / Temp
    if (name.includes('temp') || type.includes('temp') || type.includes('heat'))
      return 'M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z';

    // Humidity / Water
    if (name.includes('humid') || type.includes('humid') || name.includes('water') || type.includes('water'))
      return 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z';

    // Door / Window
    if (name.includes('door') || type.includes('door'))
      return 'M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14 M2 22h20 M14 12v0';
    if (name.includes('window') || type.includes('window'))
      return 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z M4 12h16 M12 4v16';

    // Camera
    if (name.includes('cam'))
      return 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';

    // Plug / Switch
    if (name.includes('plug') || name.includes('socket'))
      return 'M9 2v6 M15 2v6 M12 17v5 M5 8h14v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8z';

    // Motion / Sensor
    if (name.includes('motion') || type.includes('motion'))
      return 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z';

    // Smoke / CO2
    if (name.includes('smoke') || type.includes('smoke') || type.includes('co2'))
      return 'M17.5 19c0-1.7-1.3-3-3-3s-3 1.3-3 3-1.3 3-3 3-3-1.3-3-3c0-1 1-3 5-4V4c0-1.1.9-2 2-2s2 .9 2 2v11c2.7 0 4 2.2 4 5 0 .3-.1.7-.2 1';

    // Default Chip/Sensor
    return 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z M9 9h6v6H9z';
  }

  getDeviceColor(device: Device): string {
    const p = this.getDeviceIconPath(device);
    // Simple color mapping based on path "signature" or name
    const n = (device.name + device.sensorType).toLowerCase();
    if (n.includes('temp') || n.includes('heat')) return '#f87171'; // Red
    if (n.includes('water') || n.includes('humid')) return '#38bdf8'; // Blue
    if (n.includes('light')) return '#facc15'; // Yellow
    if (n.includes('door') || n.includes('security')) return '#a78bfa'; // Purple
    if (n.includes('motion')) return '#4ade80'; // Green
    return '#94a3b8'; // Default Slate
  }

  getDeviceBgColor(device: Device): string {
    const c = this.getDeviceColor(device);
    // Return CSS var or rgba
    return `rgba(${this.hexToRgb(c)}, 0.1)`;
  }

  // Helper
  private hexToRgb(hex: string): string {
    // Expand shorthand form (e.g. "03F") to full form (e.g. "0033FF")
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '148, 163, 184';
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
        error: () => { /* Unassign failed */ }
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
        error: () => {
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
            error: () => {
              this.loadData(); // Still refresh rename
              this.cancelEdit();
            }
          });
        } else {
          this.loadData();
          this.cancelEdit();
        }
      },
      error: () => { /* Rename failed */ }
    });
  }
}
