import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SmartHomeSceneComponent } from './smart-home-scene.component';
import { PhotoPlanViewComponent } from './photo-plan-view.component';
import { ModernApartmentViewerComponent } from './modern-apartment-viewer.component';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { DeviceService } from '../services/device.service';
type ViewMode = '3d-house' | 'birds-eye' | 'modern-apartment';

@Component({
   selector: 'app-smart-home-tour',
   standalone: true,
   imports: [
      CommonModule,
      SmartHomeSceneComponent,
      PhotoPlanViewComponent,
      ModernApartmentViewerComponent,
      RouterLink
   ],
   template: `
    <div class="cyber-shell" [attr.data-theme]="theme$ | async">
      
      <!-- TOP NAVIGATION BAR (Matched to Home) -->
      <nav class="cyber-nav">
        <div class="nav-left">
           <button class="nav-icon-btn"><svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
           <div class="nav-links-group">
            <a class="nav-link" routerLink="/home">Home</a>
            <a class="nav-link active">Tour</a>
            <a class="nav-link" *ngIf="(currentUser$ | async)?.role === 'Admin'" routerLink="/security">Security</a>
            <a class="nav-link" routerLink="/profile">Profile</a>
           </div>
        </div>
        <div class="nav-right">
           <div class="user-avatars" routerLink="/profile" style="cursor: pointer">
              <img [src]="resolveUrl((currentUser$ | async)?.profilePictureUrl) || 'https://i.pravatar.cc/150?u=1'" class="avatar">
           </div>
           <button class="nav-icon-btn small logout" title="Logout" (click)="logout()">
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
           </button>
           <button class="nav-icon-btn theme-switch" (click)="toggleTheme()">
              <ng-container *ngIf="(theme$ | async) === 'dark'; else moonIcon">
                 <!-- Sun Icon -->
                 <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
              </ng-container>
              <ng-template #moonIcon>
                 <!-- Moon Icon -->
                 <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </ng-template>
           </button>
        </div>
      </nav>

      <!-- MAIN CONTENT -->
      <div class="tour-container">
          
          <header class="tour-header">
             <h1>AKILLI EV TURU</h1>
             
             <!-- TABS -->
             <div class="view-tabs">
                <button class="tab-btn" [class.active]="currentView === '3d-house'" (click)="switchView('3d-house')">
                   <span class="t-icon">🏠</span> 3D Ev
                </button>
                <button class="tab-btn" [class.active]="currentView === 'birds-eye'" (click)="switchView('birds-eye')">
                   <span class="t-icon">🗺️</span> Kuş Bakışı
                </button>
                <button class="tab-btn" [class.active]="currentView === 'modern-apartment'" (click)="switchView('modern-apartment')">
                   <span class="t-icon">🏡</span> Modern Daire
                </button>
             </div>
          </header>

          <!-- SCENE CARD (Full Width) -->
          <div class="card scene-card">
              
              <div class="loader-overlay" *ngIf="isLoading">
                 <div class="spinner"></div>
                 <div class="l-txt">Yükleniyor...</div>
              </div>

              <div class="scene-host" [class.hidden]="isLoading">
                  <ng-container [ngSwitch]="currentView">
                    
                    <app-smart-home-scene
                      *ngSwitchCase="'3d-house'"
                      [initialViewMode]="'exterior'"
                      [exteriorModelUrl]="houseModelUrl"
                      [interiorModelUrl]="modernApartmentModelUrl"
                      class="scene-comp">
                    </app-smart-home-scene>

                    <app-photo-plan-view
                      *ngSwitchCase="'birds-eye'"
                      class="scene-comp">
                    </app-photo-plan-view>

                    <app-modern-apartment-viewer
                      *ngSwitchCase="'modern-apartment'"
                      class="scene-comp"
                      [devices]="(devices$ | async) || []"
                      (deviceToggled)="onDeviceToggled($event)">
                    </app-modern-apartment-viewer>

                  </ng-container>
              </div>

          </div>

      </div>
    </div>
   `,
   styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');

    :host { 
       display: block; font-family: 'Outfit', sans-serif; min-height: 100vh;
    }
    .cyber-shell { padding: 20px 40px; max-width: 1600px; margin: 0 auto; min-height: 100vh; display: flex; flex-direction: column; }

    /* TOP NAV (Copied from Home) */
    .cyber-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
    .nav-left { display: flex; align-items: center; gap: 30px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    .nav-links-group { display: flex; gap: 20px; } 
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display:grid; place-items:center; }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill:none; stroke-width: 2; }
    .nav-icon-btn.small svg { width: 20px; height: 20px; color: var(--mut); }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }
    
    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); margin-left: -10px; }
    
    /* THEME SWITCH */
    .theme-switch {
        width: 44px; height: 44px;
        background: var(--bg-card);
        border: 2px solid var(--bord);
        border-radius: 50%;
        color: var(--pri);
        transition: all 0.3s;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        display: grid; place-items: center;
    }
    .theme-switch:hover { transform: scale(1.1); box-shadow: 0 0 25px var(--pri); border-color: var(--pri); }
    .theme-switch svg { width: 24px; height: 24px; stroke-width: 2; }

    /* LAYOUT */
    .tour-container { flex: 1; display: flex; flex-direction: column; gap: 20px; height: 100%; min-height: 0; }

    .tour-header { display: flex; justify-content: space-between; align-items: center; }
    .tour-header h1 { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--txt); letter-spacing: 1px; }

    /* TABS */
    .view-tabs { display: flex; gap: 12px; background: rgba(0,0,0,0.2); padding: 6px; border-radius: 16px; border: 1px solid var(--bord); }
    .tab-btn { 
       background: transparent; border: none; color: var(--mut); 
       padding: 10px 20px; border-radius: 12px; 
       font-weight: 600; cursor: pointer; transition: .2s; 
       display: flex; align-items: center; gap: 8px; 
    }
    .tab-btn:hover { color: var(--txt); background: rgba(255,255,255,0.05); }
    .tab-btn.active { background: var(--pri); color: #fff; box-shadow: 0 0 15px rgba(231, 111, 81, 0.4); }
    .t-icon { font-size: 1.1rem; }

    /* SCENE CARD */
    .card { background: var(--bg-card); border: 1px solid var(--bord); border-radius: 24px; overflow: hidden; backdrop-filter: blur(12px); }
    .scene-card { flex: 1; min-height: 600px; position: relative; display: flex; flex-direction: column; background: #000; }
    
    .scene-host { flex: 1; position: relative; width: 100%; height: 100%; transition: opacity .4s; }
    .scene-host.hidden { opacity: 0; pointer-events: none; }
    .scene-comp { width: 100%; height: 100%; display: block; }

    /* LOADER */
    .loader-overlay { position: absolute; inset: 0; z-index: 100; background: var(--bg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; }
    .spinner { width: 40px; height: 40px; border: 4px solid rgba(128,128,128,0.1); border-top-color: var(--pri); border-radius: 50%; animation: spin 1s infinite linear; }
    .l-txt { font-weight: 600; color: var(--mut); letter-spacing: 1px; }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* THEME VARS (Copied from Home) */
    .cyber-shell { 
       --bg: #0f172a; --bg-card: rgba(30, 41, 59, 0.7); 
       --txt: #f1f5f9; --mut: #94a3b8; --bord: rgba(148, 163, 184, 0.1);
       --pri: #38bdf8; /* Sky Blue like Home */
       --sec: #818cf8; --warn: #f43f5e;
    }
    .cyber-shell[data-theme='light'] {
       --bg: #f8fafc; --bg-card: #ffffff;
       --txt: #1e293b; --mut: #64748b; --bord: #e2e8f0;
       --pri: #0284c7; 
    }

    @media(max-width: 1000px) {
       .cyber-shell { padding: 20px; }
       .tour-header { flex-direction: column; align-items: flex-start; gap: 15px; }
       .view-tabs { width: 100%; overflow-x: auto; }
       .nav-links-group { display: none; } /* Simplified nav for mobile */
       .scene-card { min-height: 500px; }
    }
   `]
})
export class SmartHomeTourComponent implements OnInit {
   theme$ = this.themeService.theme$;
   currentUser$ = this.authService.currentUser$;

   currentView: ViewMode = '3d-house';
   isLoading = false;

   houseModelUrl = '';
   modernApartmentModelUrl = '';

   devices$ = this.deviceService.getMyDevices();

   constructor(
      public themeService: ThemeService,
      public authService: AuthService,
      private deviceService: DeviceService
   ) { }

   ngOnInit() {
      // Initial load
      this.simulateLoad();
   }

   toggleTheme() { this.themeService.toggleTheme(); }

   logout() {
      this.authService.logout();
   }

   resolveUrl(url: string | undefined): string {
      if (!url) return '';
      if (url.startsWith('http')) return url;
      return `http://localhost:5083${url}`;
   }

   switchView(view: ViewMode): void {
      if (this.currentView === view) return;
      this.currentView = view;
      // Trigger loading state for better UX
      this.simulateLoad();
   }

   simulateLoad() {
      this.isLoading = true;
      setTimeout(() => {
         this.isLoading = false;
      }, 1000);
   }

   onDeviceToggled(event: { deviceId?: string, name: string, state: boolean }) {
      console.log('Toggling device:', event);
      // 1. Find device by name if ID not provided (mapping 3D object -> Device)
      // This logic ideally happens in the Viewer, but here is fine too if we pass the full map.
      // Actually, best to find the real device ID from the list
      this.devices$.subscribe(devices => {
         const match = devices.find(d =>
            d.name.toLowerCase().includes(event.name.toLowerCase()) ||
            d.serialNumber.toLowerCase() === event.name.toLowerCase()
         );

         if (match) {
            this.deviceService.controlDevice(match.id, 'toggle').subscribe({
               next: () => console.log('Device toggled successfully'),
               error: (err) => console.error('Failed to toggle device', err)
            });
         } else {
            console.warn('No matching real device found for 3D object:', event.name);
         }
      });
   }
}
