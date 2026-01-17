import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { take } from 'rxjs/operators';
import { SmartHomeSceneComponent } from './smart-home-scene.component';
import { ModernApartmentViewerComponent } from './modern-apartment-viewer.component';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { DeviceService } from '../services/device.service';
type ViewMode = '3d-house' | 'modern-apartment';

@Component({
   selector: 'app-smart-home-tour',
   standalone: true,
   imports: [
      CommonModule,
      ModernApartmentViewerComponent
   ],
   template: `
    <div class="cyber-shell" [attr.data-theme]="theme$ | async">
      
      <!-- MAIN CONTENT -->
      <div class="tour-container">
          
          <!-- SCENE CARD (Full Width) -->
          <div class="card scene-card">
              
              <div class="loader-overlay" *ngIf="isLoading">
                 <div class="spinner"></div>
                 <div class="l-txt">Loading...</div>
              </div>

              <div class="scene-host" [class.hidden]="isLoading">
                <app-modern-apartment-viewer
                  class="scene-comp"
                  [modelUrl]="modernApartmentModelUrl"
                  [devices]="(devices$ | async) || []"
                  (deviceToggled)="onDeviceToggled($event)">
                </app-modern-apartment-viewer>
              </div>

          </div>

      </div>
    </div>
   `,
   styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');

    :host {
       display: block; font-family: 'Outfit', sans-serif; height: 100%;
    }
    .cyber-shell {
      padding: 24px;
      max-width: 1600px;
      margin: 0 auto;
      height: calc(100vh - 80px); /* Account for navbar */
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
    }

    /* LAYOUT */
    .tour-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0; /* Important for flex child to shrink */
      overflow: hidden;
    }

    /* SCENE CARD */
    .card { background: var(--bg-card); border: 1px solid var(--bord); border-radius: 20px; overflow: hidden; backdrop-filter: blur(12px); }
    .scene-card {
      flex: 1;
      position: relative;
      display: flex;
      flex-direction: column;
      background: var(--scene-bg);
      min-height: 0; /* Important for flex child to shrink */
      border-radius: 16px; /* Smaller radius to avoid corner gaps */
    }

    .scene-host {
      flex: 1;
      position: relative;
      width: 100%;
      min-height: 0; /* Important for flex child to shrink */
      transition: opacity .4s;
    }
    .scene-host.hidden { opacity: 0; pointer-events: none; }
    .scene-comp { width: 100%; height: 100%; display: block; }

    /* LOADER */
    .loader-overlay { position: absolute; inset: 0; z-index: 100; background: var(--scene-bg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; }
    .spinner { width: 40px; height: 40px; border: 4px solid rgba(128,128,128,0.1); border-top-color: var(--pri); border-radius: 50%; animation: spin 1s infinite linear; }
    .l-txt { font-weight: 600; color: var(--mut); letter-spacing: 1px; }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* THEME VARS (Copied from Home) */
    .cyber-shell {
       --bg: #0f172a;
       --bg-card: rgba(30, 41, 59, 0.7);
       --scene-bg: #1e293b;
       --txt: #f1f5f9;
       --mut: #94a3b8;
       --bord: rgba(148, 163, 184, 0.1);
       --pri: #38bdf8;
       --sec: #818cf8;
       --warn: #f43f5e;
    }
    .cyber-shell[data-theme='light'] {
       --bg: #f8fafc;
       --bg-card: #ffffff;
       --scene-bg: #f1f5f9;
       --txt: #1e293b;
       --mut: #64748b;
       --bord: #e2e8f0;
       --pri: #0284c7;
    }

    @media(max-width: 1000px) {
       .cyber-shell { padding: 20px; }
       .scene-card { min-height: 500px; }
    }
   `]
})
export class SmartHomeTourComponent implements OnInit {
   theme$ = this.themeService.theme$;
   currentUser$ = this.authService.currentUser$;

   isLoading = false;
   modernApartmentModelUrl = 'assets/models/zort.glb';

   devices$ = this.deviceService.devices$;

   constructor(
      public themeService: ThemeService,
      public authService: AuthService,
      private deviceService: DeviceService
   ) { }

   ngOnInit() {
      this.simulateLoad();
      // Load devices initially and keep them updated
      this.deviceService.loadDevices();
      
      // Refresh devices every 3 seconds to sync with room card changes
      setInterval(() => {
         this.deviceService.loadDevices();
      }, 3000);
   }

   simulateLoad() {
      this.isLoading = true;
      setTimeout(() => {
         this.isLoading = false;
      }, 1000);
   }

   onDeviceToggled(event: { deviceId?: string, name: string, state: boolean }) {
      if (event.deviceId) {
         this.deviceService.controlDevice(event.deviceId, 'toggle').subscribe({
            next: () => console.log('Device toggled successfully by ID'),
            error: (err) => console.error('Failed to toggle device by ID', err)
         });
         return;
      }

      // Fallback to name matching if no ID (e.g. initial meshes or unmapped)
      this.devices$.pipe(take(1)).subscribe(devices => {
         const match = devices.find(d =>
            d.name.toLowerCase().includes(event.name.toLowerCase()) ||
            d.serialNumber.toLowerCase() === event.name.toLowerCase()
         );

         if (match) {
            this.deviceService.controlDevice(match.id, 'toggle').subscribe({
               next: () => console.log('Device toggled successfully by name'),
               error: (err) => console.error('Failed to toggle device by name', err)
            });
         }
      });
   }
}
