import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DashboardApiService, RoomStatusDto, NotificationDto, EnergyStatsDto } from '../services/dashboard-api.service';
import { AuthService } from '../services/auth.service';

interface Scene {
   id: string;
   name: string;
   gradient: string;
   glow: string;
}

interface Preset {
   name: string;
   roomIds: string[];
   opts: any;
   image?: string;
}

interface RoomVM {
   id: string;
   name: string;
   imageUrl: string;
   subtitle: string;
}

@Component({
   selector: 'app-scenes',
   standalone: true,
   imports: [RouterLink, FormsModule, CommonModule],
   template: `
    <div class="cyber-shell">
      
      <!-- AWAY MODE BANNER -->
      <div class="away-banner" *ngIf="isAwayModeActive">
          <span>🛡️ AWAY MODE ACTIVE</span>
          <button class="away-btn" (click)="exitAwayMode()">EXIT MODE</button>
      </div>

      <!-- TOAST NOTIFICATION -->
      <div class="toast-overlay" *ngIf="toastMsg" [class.error]="toastType === 'error'">
          {{ toastMsg }}
      </div>

      <!-- NAV - STANDARD HOME STYLE -->
      <nav class="cyber-nav">
        <div class="nav-left">
           <button class="nav-icon-btn back-home" routerLink="/home"><svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg></button>
           <div class="nav-links-row">
             <a class="nav-link" routerLink="/home">Home</a>
             <a class="nav-link" routerLink="/tour">Tour</a>
             <a class="nav-link" *ngIf="(currentUser$ | async)?.role === 'Admin'" routerLink="/security">Security</a>
             <a class="nav-link" routerLink="/profile">Profile</a>
           </div>
           <a class="nav-link active">Scenes</a>
        </div>
        <div class="nav-right">
           <div class="user-avatars">
              <img [src]="'/assets/avatar-placeholder.png'" class="avatar">
           </div>
        </div>
      </nav>

      <div class="dashboard-grid">
         
         <!-- MAIN CONTENT (Left) -->
         <div class="main-content">
            
            <header class="page-header">
               <div class="titles">
                   <h1>Smart Scenes</h1>
                   <span class="subtitle">Manage your home automation presets</span>
               </div>
               <div class="weather-widget">
                  <span class="icon-sun">☀️</span>
                  <div class="w-info">
                     <span class="temp">22°C</span>
                     <span class="cond">Sunny</span>
                  </div>
               </div>
            </header>

            <!-- QUICK SCENES -->
            <section class="section-block">
               <h3>Quick Scenes</h3>
               <div class="scenes-row">
                  <div class="scene-card" *ngFor="let s of scenes" 
                       (click)="selectScene(s)"
                       [class.active-card]="activeSceneId === s.id"
                       [style.background]="s.gradient"
                       [style.boxShadow]="'0 10px 30px ' + s.glow">
                     <span class="s-name">{{s.name}}</span>
                  </div>
               </div>

               <!-- SCENE CONFIG PANEL -->
               <div class="config-panel" *ngIf="activeSceneId">
                   <div class="cp-loading" *ngIf="isLoading"><div class="spinner"></div></div>
                   
                   <div class="cp-header">
                       <div class="cp-title-row">
                           <h4>Configure {{ getSceneName(activeSceneId) }}</h4>
                           <span class="scene-hint-text">{{ getSceneHint(activeSceneId) }}</span>
                       </div>
                       <button class="cp-close" (click)="activeSceneId = null">×</button>
                   </div>
                   
                   <!-- PRESETS MANAGEMENT -->
                   <div class="presets-section" *ngIf="presets[activeSceneId]?.length">
                       <p class="cp-label">My Saved Modes:</p>
                       <div class="preset-list">
                           <div class="preset-card" *ngFor="let p of presets[activeSceneId]; let i = index" (click)="loadPreset(p)">
                               <div class="pc-image" *ngIf="p.image" [style.backgroundImage]="'url(' + p.image + ')'"></div>
                               <div class="pc-content">
                                   <span class="pc-name">{{p.name}}</span>
                                   <span class="pc-details">{{p.roomIds.length}} Rooms</span>
                               </div>
                               <button class="pc-del" (click)="deletePreset(activeSceneId!, i); $event.stopPropagation()">✕</button>
                           </div>
                       </div>
                   </div>

                   <p class="cp-desc">Select rooms to apply this scene:</p>
                   
                   <div class="cp-rooms">
                       <!-- Select All Card -->
                       <div class="room-select-card" (click)="toggleSelectAll()" [class.selected]="areAllSelected()">
                           <div class="rs-img-frame" style="border-style: dashed; display: grid; place-items: center; background: rgba(255,255,255,0.05);">
                               <span style="font-size: 1.5rem; color: #fff;">{{ areAllSelected() ? '✓' : '⚃' }}</span>
                           </div>
                           <span class="rs-name">All Rooms</span>
                       </div>

                       <div class="room-select-card" *ngFor="let r of rooms" 
                            (click)="toggleRoomSelection(r.id)"
                            [class.selected]="selectedRoomIds.has(r.id)">
                            <div class="rs-img-frame" [style.borderColor]="selectedRoomIds.has(r.id) ? '#3b82f6' : 'rgba(255,255,255,0.2)'">
                                <img [src]="r.imageUrl">
                                <div class="rs-overlay" *ngIf="selectedRoomIds.has(r.id)">✓</div>
                            </div>
                            <span class="rs-name">{{r.name}}</span>
                       </div>
                   </div>

                   <!-- Extra Options -->
                   <div class="cp-opts" *ngIf="activeSceneId === '4'"> 
                       <label><input type="checkbox" [(ngModel)]="optCurtains"> Control Curtains</label>
                       <label><input type="checkbox" [(ngModel)]="optLights"> Control Lights</label>
                   </div>
                   <div class="cp-opts" *ngIf="activeSceneId === '3'"> 
                       <span class="info-badge">Will Arm Security & Close Curtains</span>
                   </div>

                   <!-- Actions & Save -->
                   <div class="cp-footer">
                       <div class="save-group">
                           <div class="sg-inputs">
                               <input type="text" [(ngModel)]="presetNameInput" placeholder="New preset name...">
                               
                               <!-- Image Upload -->
                               <label class="file-btn" [class.has-img]="!!tempPresetImage" title="Upload Cover Image">
                                   <span *ngIf="!tempPresetImage">📷</span>
                                   <div *ngIf="tempPresetImage" class="mini-preview" [style.backgroundImage]="'url(' + tempPresetImage + ')'"></div>
                                   <input type="file" (change)="handleImageUpload($event)" accept="image/*">
                               </label>
                           </div>
                           <button class="cp-btn outline" (click)="savePreset()" [disabled]="!presetNameInput || !selectedRoomIds.size">Save Preset</button>
                       </div>
                       <button class="cp-btn primary" (click)="executeScene()">ACTIVATE NOW</button>
                   </div>
               </div>
            </section>

         </div>

         <!-- SIDEBAR (Right) -->
         <aside class="sidebar">
            <div class="widget-card energy-widget">
               <div class="wc-header">
                  <h4>Live Energy Consumption</h4>
               </div>
               <div class="energy-gauge">
                  <div class="gauge-ring"></div>
                  <div class="gauge-fill"></div>
                  <div class="gauge-center">
                     <span class="big-val">2.5 <small>kWh</small></span>
                     <span class="saving">40% Savings</span>
                  </div>
               </div>
            </div>

            <div class="widget-card notif-widget">
               <div class="wc-header">
                  <h4>Smart Notifications</h4>
               </div>
               <div class="notif-list">
                  <div class="n-item" *ngFor="let n of notifications">
                     <span>{{n.title}}: {{n.message}}</span>
                     <span class="arr" (click)="dismissNotif(n.id)">✕</span>
                  </div>
               </div>
            </div>
         </aside>

      </div>
    </div>
   `,
   styles: [`
    /* MATCHING HOME THEME */
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');

    :host { display: block; min-height: 100vh; font-family: 'Outfit', sans-serif; }

    .cyber-shell {
      position: relative; min-height: 100vh;
      /* removed hardcoded background to let global theme show through */
      color: var(--txt);
    }

    /* NAV MATCHING HOME */
    .cyber-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; padding: 20px 40px;}
    .nav-left { display: flex; align-items: center; gap: 20px; }
    .nav-links-row { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display:grid; place-items:center; }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill:none; stroke-width: 2; }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }

    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); background: #333; }

    /* LAYOUT */
    .dashboard-grid { 
       display: grid; grid-template-columns: 1fr 340px; gap: 50px; 
       padding: 0 40px; max-width: 1700px; margin: 0 auto; 
    }

    /* HEADER */
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 50px; }
    h1 { font-family: 'Outfit', sans-serif; font-size: 3rem; margin: 0; font-weight: 300; color: var(--txt); letter-spacing: -1px; }
    .subtitle { color: var(--mut); font-size: 1.1rem; margin-top: 6px; display: block; font-weight: 300; }
    
    .weather-widget { 
        display: flex; align-items: center; gap: 14px; 
        background: rgba(255,255,255,0.03); padding: 12px 24px; border-radius: 99px; 
        border: 1px solid var(--bord); backdrop-filter: blur(10px);
    }
    .icon-sun { font-size: 1.4rem; filter: drop-shadow(0 0 10px rgba(253, 186, 116, 0.5)); }
    .w-info { font-size: 0.95rem; font-weight: 400; color: var(--mut); }

    /* SECTIONS */
    .section-block { margin-bottom: 50px; }
    h3 { 
        font-size: 0.8rem; font-weight: 600; color: var(--mut); margin-bottom: 25px; 
        text-transform: uppercase; letter-spacing: 2px; 
    }

    /* SCENE CARDS (Glass) */
    .scenes-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 24px; }
    .scene-card {
       height: 140px; border-radius: 20px; 
       background: var(--bg-card); 
       border: 1px solid var(--bord);
       backdrop-filter: blur(12px);
       display: flex; align-items: center; justify-content: center;
       cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); 
       position: relative; overflow: hidden;
    }
    .scene-card:hover { 
        transform: translateY(-4px); 
        background: rgba(255,255,255,0.05);
        border-color: rgba(255,255,255,0.15); 
        box-shadow: 0 20px 40px -10px rgba(0,0,0,0.3); 
    }
    .scene-card.active-card { 
        border: 1px solid rgba(59, 130, 246, 0.5); 
        background: rgba(59, 130, 246, 0.05); 
        box-shadow: 0 0 30px rgba(59, 130, 246, 0.1); 
    }
    .s-name { font-size: 1.2rem; font-weight: 400; color: var(--txt); z-index: 2; letter-spacing: 0.5px; }

    /* CONFIG PANEL (Glass Modal) */
    .config-panel {
        background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.1);
        backdrop-filter: blur(24px); border-radius: 24px; padding: 40px;
        box-shadow: 0 40px 60px -10px rgba(0, 0, 0, 0.4);
        position: relative; animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1); margin-top: 30px;
    }
    .cp-header { 
        border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 24px; margin-bottom: 30px; 
        display: flex; justify-content: space-between; align-items: flex-start;
    }
    .cp-title-row { display: flex; flex-direction: column; gap: 4px; }
    .cp-header h4 { font-size: 1.5rem; font-weight: 300; color: #fff; margin: 0; }
    .scene-hint-text { font-size: 0.95rem; color: #3b82f6; font-weight: 400; }
    
    .cp-close { color: #64748b; font-size: 2rem; line-height: 1; transition: .2s; }
    .cp-close:hover { color: #f1f5f9; transform: rotate(90deg); }

    .cp-label { color: #64748b; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; }

    /* Rooms Grid */
    .cp-rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 20px; margin: 30px 0; }
    .room-select-card { display: flex; flex-direction: column; align-items: center; gap: 12px; cursor: pointer; transition: .2s; }
    .room-select-card:hover .rs-img-frame { border-color: #94a3b8; transform: scale(1.05); }
    
    .rs-img-frame {
        width: 70px; height: 70px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.1); 
        overflow: hidden; position: relative; transition: .3s; background: #020617;
    }
    .rs-img-frame img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(100%) opacity(0.5) contrast(1.2); transition: .3s; }
    .room-select-card:hover img { filter: grayscale(0%) opacity(0.8); }
    .room-select-card.selected .rs-img-frame { border-color: #3b82f6; box-shadow: 0 0 20px rgba(59, 130, 246, 0.2); transform: scale(1.1); }
    .room-select-card.selected img { filter: grayscale(0%) opacity(1); }
    
    .rs-overlay {
        position: absolute; inset: 0; background: rgba(59, 130, 246, 0.4); 
        display: grid; place-items: center; color: white; font-weight: bold; font-size: 1.4rem;
        backdrop-filter: blur(2px);
    }
    .rs-name { font-size: 0.85rem; color: #64748b; font-weight: 400; text-align: center; letter-spacing: 0.3px; }
    .room-select-card.selected .rs-name { color: #3b82f6; font-weight: 500; }

    /* Inputs & Buttons */
    .cp-footer { margin-top: 40px; padding-top: 30px; border-top: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center; }
    
    .sg-inputs { 
        background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05); 
        border-radius: 12px; padding: 6px 16px; display: flex; align-items: center; gap: 12px; 
    }
    .sg-inputs input { background: transparent; border: none; color: #f8fafc; font-size: 0.95rem; padding: 10px 0; outline: none; width: 160px; }
    
    .cp-btn { padding: 12px 30px; border-radius: 12px; font-weight: 500; font-size: 0.95rem; transition: .2s; cursor: pointer; border: none; letter-spacing: 0.5px; }
    .cp-btn.primary { 
        background: linear-gradient(135deg, #3b82f6 0%, #f97316 100%); 
        color: #fff; box-shadow: 0 10px 20px -5px rgba(59, 130, 246, 0.4); 
    }
    .cp-btn.primary:hover { box-shadow: 0 15px 30px -5px rgba(59, 130, 246, 0.6); transform: translateY(-2px); }
    .cp-btn.outline { background: transparent; border: 1px solid rgba(255,255,255,0.1); color: #94a3b8; }
    .cp-btn.outline:hover { border-color: #cbd5e1; color: #fff; background: rgba(255,255,255,0.02); }
    .cp-btn:disabled { opacity: 0.4; cursor: not-allowed; transform: none !important; box-shadow: none !important; }

    /* SIDEBAR - FLOATING GLASS */
    .sidebar { display: flex; flex-direction: column; gap: 40px; }
    .widget-card {
       background: rgba(255, 255, 255, 0.02); backdrop-filter: blur(16px);
       border: 1px solid rgba(255,255,255,0.05); border-radius: 24px; padding: 30px;
       transition: .3s;
    }
    .widget-card:hover { border-color: rgba(255,255,255,0.1); background: rgba(255, 255, 255, 0.03); }
    .wc-header { margin-bottom: 24px; }
    .wc-header h4 { margin: 0; font-size: 0.85rem; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1.5px; }
    
    /* Elegant Gauge */
    .energy-gauge { position: relative; width: 200px; height: 200px; margin: 0 auto; display: grid; place-items: center; }
    .gauge-ring { position: absolute; inset: 0; border-radius: 50%; border: 2px solid rgba(255,255,255,0.05); }
    .gauge-fill {
       position: absolute; inset: 4px; border-radius: 50%; border: 2px solid transparent;
       border-top-color: #3b82f6; border-right-color: #3b82f6;
       transform: rotate(45deg); filter: drop-shadow(0 0 15px #3b82f6);
    }
    .gauge-center { display: flex; flex-direction: column; align-items: center; text-align: center; }
    .big-val { font-size: 2.5rem; font-weight: 200; color: #fff; letter-spacing: -1px; }
    .big-val small { font-size: 1rem; color: #64748b; font-weight: 400; margin-left: 4px; }
    .saving { font-size: 0.85rem; color: #22c55e; margin-top: 8px; font-weight: 500; letter-spacing: 0.5px; }

    /* Toast Notifications */
    .notif-list { display: flex; flex-direction: column; gap: 16px; }
    .n-item {
       background: rgba(0,0,0,0.3); padding: 16px 20px; border-radius: 12px;
       font-size: 0.9rem; color: #cbd5e1; display: flex; justify-content: space-between; align-items: center;
       border-left: 2px solid rgba(59, 130, 246, 0.5); 
       cursor: pointer; transition: .2s; backdrop-filter: blur(10px);
    }
    .n-item:hover { background: rgba(255,255,255,0.05); transform: translateX(5px); border-left-color: #3b82f6; }
    .arr { color: #64748b; font-weight: bold; font-size: 0.8rem; opacity: 0; transition: .2s; }
    .n-item:hover .arr { opacity: 1; }

    @media (max-width: 1000px) {
       .dashboard-grid { grid-template-columns: 1fr; padding: 30px; }
    }
    .file-btn { 
        position: relative; width: 40px; height: 40px; border-radius: 12px; 
        background: rgba(255,255,255,0.05); cursor: pointer; display: grid; place-items: center; transition: .2s; overflow: hidden;
    }
    .file-btn:hover { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
    .file-btn.has-img { border: 1px solid #3b82f6; }
    
    @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); filter: blur(10px); } to { opacity: 1; transform: translateY(0); filter: blur(0); } }
   
   `]
})
export class ScenesComponent implements OnInit {

   scenes: Scene[] = [];
   rooms: RoomVM[] = [
      {
         id: '1', name: 'Garage', subtitle: 'Vehicle & Door Control', imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dcf18193c?auto=format&fit=crop&w=400&q=80'
      },
      {
         id: '3', name: 'Living Room', subtitle: 'Guest & Event', imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80'
      },
      {
         id: '2', name: 'Sitting Room', subtitle: 'Daily Life', imageUrl: 'https://images.unsplash.com/photo-1535049752-3baf525dd015?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8ODZ8fG90dXJtYSUyMG9kYXMlQzQlQjF8ZW58MHx8MHx8fDA%3D'
      },
      {
         id: '6', name: 'Kitchen', subtitle: 'Dining & Security', imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80'
      },
      {
         id: '4', name: 'Bedroom', subtitle: 'Rest', imageUrl: 'https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?auto=format&fit=crop&w=400&q=80'
      },
      {
         id: '5', name: 'Kids Room', subtitle: 'Play & Sleep', imageUrl: 'https://images.unsplash.com/photo-1758790015866-eca4eead1900?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTZ8fCVDMyVBN29jdWslMjBvZGFzJUM0JUIxfGVufDB8fDB8fHww'
      },
      {
         id: '7', name: 'Bathroom', subtitle: 'Hygiene', imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80'
      },
      {
         id: '8', name: 'Hallway', subtitle: 'Passage', imageUrl: 'https://images.unsplash.com/photo-1599281874238-0c30e1034fb2?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTB8fGtvcmlkb3J8ZW58MHx8MHx8fDA%3D'
      }
   ];
   notifications: NotificationDto[] = [];
   energyStats: EnergyStatsDto[] = [];


   // State for Configuration
   activeSceneId: string | null = null;
   selectedRoomIds: Set<string> = new Set();

   // Advanced Options
   optLights: boolean = true;
   optCurtains: boolean = true;

   // UI State
   isLoading: boolean = false;
   isAwayModeActive: boolean = false;
   toastMsg: string | null = null;
   toastType: 'success' | 'error' = 'success';

   // Presets
   presets: { [sceneId: string]: Preset[] } = {};
   presetNameInput: string = '';
   tempPresetImage: string | null = null;
   currentUser$ = this.auth.currentUser$;

   constructor(private api: DashboardApiService, private auth: AuthService) { }

   ngOnInit(): void {
      this.api.getScenes().subscribe(s => {
         this.scenes = s.map(scene => ({
            id: scene.id,
            name: scene.name,
            gradient: scene.color === '#f6ad55' ? 'linear-gradient(135deg, #dd6b20 0%, #c05621 100%)' :
               scene.color === '#9f7aea' ? 'linear-gradient(135deg, #805ad5 0%, #6b46c1 100%)' :
                  'linear-gradient(135deg, #3182ce 0%, #2b6cb0 100%)',
            glow: scene.color === '#f6ad55' ? '#dd6b20' :
               scene.color === '#9f7aea' ? '#805ad5' : '#3182ce'
         }));
      });

      this.api.getNotifications().subscribe(n => this.notifications = n);
      this.api.getEnergyStats().subscribe(e => this.energyStats = e);

      // Load Presets
      const saved = localStorage.getItem('scenePresets');
      if (saved) this.presets = JSON.parse(saved);

      // Load Away State
      const awayState = localStorage.getItem('awayModeActive');
      this.isAwayModeActive = awayState === 'true';
   }

   getSceneName(id: string | null): string {
      if (!id) return '';
      const scene = this.scenes.find(s => s.id === id);
      return scene ? scene.name : '';
   }

   selectScene(s: Scene) {
      if (this.activeSceneId === s.id) {
         this.activeSceneId = null;
         this.presetNameInput = '';
         return;
      }

      this.activeSceneId = s.id;
      this.selectedRoomIds.clear();
      this.presetNameInput = '';
   }

   getSceneHint(id: string | null): string {
      switch (id) {
         case '1': return 'Opens curtains, sets lights to 80%, prepares for the day.';
         case '2': return 'Dims lights to 20%, closes curtains, mutes notifications.';
         case '3': return 'Locks doors, arms security sensors, turns off all devices.';
         case '4': return 'Sets ambient lighting to warm tones, creates a calm atmosphere.';
         default: return 'Configure devices for this scene.';
      }
   }

   toggleRoomSelection(roomId: string) {
      if (this.selectedRoomIds.has(roomId)) this.selectedRoomIds.delete(roomId);
      else this.selectedRoomIds.add(roomId);
   }

   areAllSelected(): boolean {
      return this.rooms.length > 0 && this.selectedRoomIds.size === this.rooms.length;
   }

   toggleSelectAll() {
      if (this.areAllSelected()) {
         this.selectedRoomIds.clear();
      } else {
         this.rooms.forEach(r => this.selectedRoomIds.add(r.id));
      }
   }

   showToast(msg: string, type: 'success' | 'error' = 'success') {
      this.toastMsg = msg;
      this.toastType = type;
      setTimeout(() => {
         this.toastMsg = null;
      }, 3000);
   }

   handleImageUpload(event: any) {
      const file = event.target.files[0];
      if (file) {
         const reader = new FileReader();
         reader.onload = (e: any) => {
            this.tempPresetImage = e.target.result;
            this.showToast('Image uploaded! Click Save to finish.', 'success');
         };
         reader.readAsDataURL(file);
      }
   }

   // --- PRESET MANAGEMENT ---
   savePreset() {
      if (!this.activeSceneId || !this.presetNameInput.trim()) return;

      const newPreset: Preset = {
         name: this.presetNameInput,
         roomIds: Array.from(this.selectedRoomIds),
         opts: { lights: this.optLights, curtains: this.optCurtains },
         image: this.tempPresetImage || undefined
      };

      if (!this.presets[this.activeSceneId]) this.presets[this.activeSceneId] = [];
      this.presets[this.activeSceneId].push(newPreset);

      localStorage.setItem('scenePresets', JSON.stringify(this.presets));
      this.presetNameInput = '';
      this.tempPresetImage = null;
      this.showToast('Preset saved successfully!', 'success');
   }

   loadPreset(preset: Preset) {
      this.selectedRoomIds.clear();
      preset.roomIds.forEach((rid: string) => this.selectedRoomIds.add(rid));
      if (preset.opts) {
         this.optLights = preset.opts.lights;
         this.optCurtains = preset.opts.curtains;
      }
   }

   deletePreset(sceneId: string, index: number) {
      if (this.presets[sceneId]) {
         this.presets[sceneId].splice(index, 1);
         localStorage.setItem('scenePresets', JSON.stringify(this.presets));
         this.showToast('Preset deleted.', 'success');
      }
   }

   // --- ACTION EXECUTION ---
   executeScene() {
      if (!this.activeSceneId) return;
      if (this.selectedRoomIds.size === 0) {
         this.showToast('Please select at least one room.', 'error');
         return;
      }

      this.isLoading = true;
      const rooms = Array.from(this.selectedRoomIds);
      let payload: any = { roomIds: rooms };

      // Specific Logic per Scene
      // 1=Good Morning, 2=Cinema, 3=Away, 4=Relax (IDs from mock service)
      switch (this.activeSceneId) {
         case '2': // Cinema
            payload.actions = { curtains: 'CLOSE', sensorTarget: 'CINEMA_PRESET' };
            break;
         case '1': // Good Morning
            payload.actions = { curtains: 'OPEN' };
            break;
         case '3': // Away
            payload.actions = { curtains: 'CLOSE', motionArmed: true, temp: 22 };
            break;
         case '4': // Relax
            payload.actions = {
               notifications: 'MUTE',
               lights: this.optLights ? 'DIM' : 'NO_CHANGE',
               curtains: this.optCurtains ? 'CLOSE' : 'NO_CHANGE'
            };
            break;
      }

      console.log('Executing Advanced Scene:', payload);

      this.api.activateScene(this.activeSceneId, payload).subscribe(() => {
         this.isLoading = false;

         const sName = this.getSceneName(this.activeSceneId);
         this.showToast(`${sName} Activated in ${this.selectedRoomIds.size} rooms!`, 'success');

         if (this.activeSceneId === '3') {
            this.isAwayModeActive = true;
            localStorage.setItem('awayModeActive', 'true');
         }

         this.activeSceneId = null; // Close panel
      });
   }

   exitAwayMode() {
      this.isLoading = true;
      // Simulate API call to disarm
      setTimeout(() => {
         this.isAwayModeActive = false;
         localStorage.setItem('awayModeActive', 'false');
         this.isLoading = false;
         this.showToast('Away mode deactivated.', 'success');
      }, 800);
   }

   dismissNotif(id: string) {
      this.api.dismissNotification(id).subscribe(() => {
         this.notifications = this.notifications.filter(n => n.id !== id);
      });
   }
}
