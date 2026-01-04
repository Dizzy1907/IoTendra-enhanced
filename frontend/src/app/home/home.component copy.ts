import {
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
  ElementRef,
  OnDestroy,
  HostListener,
  NgZone,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { Subscription } from 'rxjs';
import { HttpClientModule, HttpClient } from '@angular/common/http';
import {
  DashboardApiService,
  DeviceDto,
  SceneDto,
  NotificationDto,
  EnergyStatsDto,
  RecommendationDto,
} from '../services/dashboard-api.service';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';

Chart.register(...registerables);

export interface RoomVM {
  id: string;
  name: string;
  imageUrl: string;
  subtitle: string;
  temp: number;
  humidity: number;
  motion: boolean;
  smoke: boolean;
  leak: boolean;
  lights: boolean;
  curtainOpen: boolean;
  doorLocked: boolean;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, HttpClientModule],
  providers: [DatePipe],
  template: `
    <div class="cyber-shell" [attr.data-theme]="theme$ | async">
      
      <!-- TOP NAVIGATION BAR -->
      <nav class="cyber-nav">
        <div class="nav-left">
           <button class="nav-icon-btn"><svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
           <div class="nav-links-group">
            <a class="nav-link active">Home</a>
            <a class="nav-link" routerLink="/scenes">Scenes</a>
            <a class="nav-link" routerLink="/tour">Tour</a>
            <a class="nav-link" *ngIf="(currentUser$ | async)?.role === 'Admin'" routerLink="/security">Security</a>
            <a class="nav-link" routerLink="/profile">Profile</a>
          </div>
        </div>
        <div class="nav-right">
           <div class="user-avatars" routerLink="/profile" style="cursor: pointer">
              <img [src]="resolveUrl((currentUser$ | async)?.profilePictureUrl) || 'https://i.pravatar.cc/150?u=1'" class="avatar">
           </div>
           <button class="nav-icon-btn small" [class.active]="isListening" (click)="startVoiceControl()"><svg viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg></button>
           <button class="nav-icon-btn small logout" title="Logout" (click)="logout()">
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
           </button>
           <button class="nav-icon-btn theme-switch" (click)="toggleTheme()">
              <ng-container *ngIf="(theme$ | async) === 'dark'; else moonIcon">
                 <!-- Sun Icon (Switch to Light) -->
                 <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
              </ng-container>
              <ng-template #moonIcon>
                 <!-- Moon Icon (Switch to Dark) -->
                 <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </ng-template>
           </button>
        </div>
      </nav>

      <!-- MAIN LAYOUT GRID -->
      <div class="cyber-grid" *ngIf="!selectedRoom">
          
          <!-- MAIN CONTENT (Left/Center): ROOMS -->
          <div class="col-main">
              
              <div class="section-title" style="font-size: 1.5rem; margin-bottom: 20px;">My Rooms</div>
              <div class="rooms-grid">
                  <div class="room-card" *ngFor="let r of rooms" (click)="selectRoom(r)" style="height: 220px;">
                      <div class="rc-bg" [style.backgroundImage]="'url(' + r.imageUrl + ')'"></div>
                      <div class="rc-overlay">
                          <div class="rc-top">
                              <span class="rc-icon">🏠</span>
                              <div class="rc-indicators" style="display:flex; gap:6px;">
                                 <!-- Sensor Icons only if alert/active -->
                                 <div *ngIf="r.motion" class="mini-icon warn" title="Motion Detected">
                                     <svg viewBox="0 0 24 24"><path d="M21 21v-5a2 2 0 0 0-2-2H3.6l.2-1a2 2 0 0 1 2-1.7l1.3-.3a5 5 0 0 0 4-3.8l.2-1a5 5 0 0 1 4-3.8l1.7-.5a3 3 0 0 0 1.8-3.3 3 3 0 0 0-1.2-2.1l-.8-.6a4 4 0 0 0-3.3-.3L8.3 2.1A5 5 0 0 0 4.1 6v.1l-.3 1.6A5 5 0 0 0 7 13.5l1.6.4v7h12.4z"/></svg>
                                 </div>
                                 <div *ngIf="r.smoke" class="mini-icon crit" title="Smoke Alert">
                                    <svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 0 1 5 5v1h2v2h-2v1a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5v-1H0V8h2V7a5 5 0 0 1 5-5h5zm0 2H7a3 3 0 0 0-3 3v4a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3z"/></svg> 
                                 </div>
                                 <div *ngIf="r.leak" class="mini-icon crit" title="Water Leak">
                                    <svg viewBox="0 0 24 24"><path d="M12 2.69l5.74 5.88a6 6 0 0 1-5.74 9.17A6 6 0 0 1 6.26 8.57L12 2.69z"/></svg>
                                 </div>
                              </div>
                          </div>
                          <div class="rc-bot">
                              <h3>{{r.name}}</h3>
                              <div class="rc-info">
                                  <span>{{formatTemp(r.temp)}}</span>
                                  <span>•</span>
                                  <span>{{r.subtitle}}</span>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>

              <!-- Sensor History below rooms -->
               <div class="sensor-analytics-section">
                 <div class="sa-header">
                     <h3>Sensor History & Alarms</h3>
                     <div class="sa-filters">
                         <button class="filter-btn" [class.active]="chartFilter==='12h'" (click)="setFilter('12h')">12h</button>
                         <button class="filter-btn" [class.active]="chartFilter==='24h'" (click)="setFilter('24h')">24h</button>
                         <button class="filter-btn" [class.active]="chartFilter==='48h'" (click)="setFilter('48h')">48h</button>
                     </div>
                 </div>
                 <div class="sa-content">
                     <div class="sa-chart-container" style="height: 250px;">
                         <canvas #sensorHistoryChart></canvas>
                     </div>
                 </div>
              </div>

          </div>

          <!-- SIDEBAR (Right) -->
          <div class="col-sidebar">

              <!-- NOTIFICATIONS PANEL (Emergencies First) -->
              <div class="card status-panel" style="padding: 0; overflow: hidden; border:none; background: transparent;">
                  <div class="section-title" style="margin-bottom: 12px; padding-left: 4px;">Device Status & Alerts</div>
                  <div class="status-list" style="display: flex; flex-direction: column; gap: 8px;">
                      <!-- Sorted Notifications: Alert/Crit first -->
                      <ng-container *ngFor="let n of notifications">
                          <div class="status-row" [class.is-alert]="n.isAlert" style="display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; background: var(--bg-card); border-radius: 12px; border: 1px solid var(--bord);">
                              <div style="display:flex; align-items:center; gap:12px;">
                                  <div class="sr-icon" [style.color]="n.isAlert ? '#f43f5e' : 'var(--pri)'" style="background: rgba(255,255,255,0.05); width: 36px; height: 36px; display: grid; place-items:center; border-radius: 8px;">
                                      <!-- Icon based on logic -->
                                      <span *ngIf="n.icon==='motion'">🏃</span>
                                      <span *ngIf="n.icon==='smoke'">🔥</span>
                                      <span *ngIf="n.icon==='water'">💧</span>
                                      <span *ngIf="n.icon!=='motion' && n.icon!=='smoke' && n.icon!=='water'">🔔</span>
                                  </div>
                                  <div style="display:flex; flex-direction:column;">
                                      <span style="font-weight: 600; font-size: 0.9rem;">{{n.title}}</span>
                                      <span style="font-size: 0.75rem; color: var(--mut);">{{n.desc}}</span>
                                  </div>
                              </div>
                              <div class="sr-status">
                                  <span *ngIf="n.isAlert" style="color: #f43f5e; font-weight: 700; font-size: 0.8rem;">ALERT</span>
                                  <span *ngIf="!n.isAlert" style="color: #22c55e; font-size: 0.8rem;">Active</span>
                              </div>
                          </div>
                      </ng-container>
                       <div *ngIf="notifications.length === 0" style="padding: 20px; text-align: center; color: var(--mut); background: var(--bg-card); border-radius: 12px;">
                          No active alerts
                       </div>
                  </div>
              </div>
              
              <!-- Quick Action Card -->
              <div class="card quick-action">
                  <div class="qa-header">
                      <h3>Quick Action</h3>
                  </div>
                  
                  <div class="qa-content" style="flex-direction: column;">
                       <div class="qa-weather-wrap" style="background: linear-gradient(135deg, #a8a29e 0%, #78716c 100%); padding: 16px; border-radius: 20px; color: white; display:flex; justify-content: space-between; align-items: center; margin-bottom: 16px; box-shadow: 0 4px 15px rgba(0,0,0,0.1);">
                          <div style="display:flex; align-items:center; gap:12px;">
                              <span style="font-size: 2.5rem;">☁️</span>
                              <div>
                                  <div style="font-size: 1.8rem; font-weight:700;">6°C</div>
                                  <div style="opacity:0.9;">Rainy</div>
                              </div>
                          </div>
                          <!-- 7 Day Mini List -->
                          <div style="display:flex; gap:8px;">
                              <div *ngFor="let d of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']" style="display:flex; flex-direction:column; align-items:center; font-size:0.7rem; opacity:0.8;">
                                  <span>{{d}}</span>
                                  <span>🌧️</span>
                                  <span>6°</span>
                              </div>
                          </div>
                       </div>
                      
                      <div class="qa-buttons" style="width: 100%;">
                          <button class="act-btn security" [class.active]="securityArmed" (click)="securityArmed = !securityArmed">
                              <div class="icon-circle"><svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
                              <span>{{securityArmed ? 'Armed' : 'Arm Security'}}</span>
                          </button>
                          <button class="act-btn" [class.active]="moodLighting" (click)="triggerScene('Mood')">
                              <div class="icon-circle"><svg viewBox="0 0 24 24"><path d="M12 2v8"/><path d="m4.93 4.93 1.41 1.41"/><path d="M2 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="M12 18v4"/><path d="m17.66 17.66 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/></svg></div>
                              <span>Mood</span>
                          </button>
                      </div>
                  </div>
              </div>

<!-- Energy Liquid Widget -->
              <div class="card energy-card" style="padding: 0; position: relative; overflow: hidden; min-height: 320px; display: flex; align-items: center; justify-content: center;">
                  <!-- Liquid Backgrounds -->
                  <div class="liquid-bg">
                      <div class="blob b1"></div>
                      <div class="blob b2"></div>
                      <div class="blob b3"></div>
                  </div>
                  
                  <!-- Glass Overlay Circle -->
                  <div class="glass-circle">
                      <div class="energy-values">
                          <div class="ev-item">
                              <span class="ev-num">{{totalKwh}}</span>
                              <span class="ev-lbl">kWh Usage</span>
                          </div>
                          <div class="ev-divider"></div>
                          <div class="ev-item">
                              <span class="ev-num">{{estimatedCost}}</span>
                              <span class="ev-lbl">Cost ($)</span>
                          </div>
                      </div>
                  </div>
              </div>

              <!-- Notifications Removed from bottom, moved to top -->

              <!-- Smart Recommendations -->
              <div class="card smart-recs">
                  <div class="card-head"><h4>Suggestions</h4></div>
                  <div class="rec-item" *ngFor="let rec of recommendations">
                      <div class="rec-icon">{{rec.icon}}</div>
                      <div class="rec-text">
                          <span class="rt-t">{{rec.title}}</span>
                      </div>
                      <label class="switch small">
                          <input type="checkbox" [checked]="rec.isActive" (change)="toggleRec(rec, $event)">
                          <span class="slider round"></span>
                      </label>
                  </div>
              </div>

          </div>
      </div>

      <!-- VOICE LISTENING MODAL -->
      <div class="voice-modal" *ngIf="showVoiceModal">
          <div class="vm-content">
             <div class="vm-icon">
                <svg viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
                <div class="vm-pulse"></div>
             </div>
             <h2>Listening...</h2>
             <p>Try saying "Salon", "Mutfak", "Otopark"</p>
          </div>
      </div>

      <!-- DETAIL VIEW OVERLAY (Preserved) -->
      <div class="view-detail-overlay" *ngIf="selectedRoom">
          <div class="detail-container glass-panel">
             <header class="detail-head">
                <button class="back-btn" (click)="clearSelection()">
                  <svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
                  Back to Dashboard
                </button>
                <h2>{{selectedRoom.name}} Controls</h2>
             </header>

             <div class="detail-content">
                <!-- SENSORS STACK -->
                <div class="sensor-stack">
                   
                   <!-- Light -->
<!-- Light (Realistic Bulb) -->
                    <div class="sensor-card glass-panel interactive bulb-card" [class.on]="lightPercent > 0">
                       <div class="sc-head">
                          <div class="sc-icon">
                             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 13.53a7 7 0 1 0-6.18 0A5 5 0 0 1 13 18h-2a5 5 0 0 1 4.09-4.47z"/></svg>
                          </div>
                          <span>{{selectedRoom.name}} Light</span>
                          <label class="switch">
                             <input type="checkbox" [checked]="lightPercent > 0" (change)="toggleLight()">
                             <span class="slider round"></span>
                          </label>
                       </div>
                       
                       <div class="bulb-stage-wrapper">
                           <!-- Circular Slider Area -->
                           <div class="bulb-interactive-area" (mousedown)="startLightDrag($event)" (touchstart)="startLightDrag($event)">
                               <svg class="bulb-slider-ring" viewBox="0 0 200 200">
                                   <!-- Background Track -->
                                   <circle cx="100" cy="100" r="90" class="bs-track" />
                                   <!-- Active Progress -->
                                   <circle cx="100" cy="100" r="90" class="bs-progress"
                                      [attr.stroke-dasharray]="565"
                                      [attr.stroke-dashoffset]="565 - (565 * lightPercent / 100)" 
                                      transform="rotate(-90 100 100)" />
                                   <!-- Knob (Calculated position) -->
                                   <circle class="bs-knob" r="8" width="0" height="0"
                                      [attr.cx]="100 + 90 * getCos(lightPercent)"
                                      [attr.cy]="100 + 90 * getSin(lightPercent)" />
                               </svg>

                               <!-- The Realistic Bulb -->
                               <div class="realistic-bulb">
                                   <div class="rb-wire"></div>
                                   <div class="rb-socket"></div>
                                   <div class="rb-glass">
                                       <div class="rb-filament"></div>
                                       <div class="rb-glow-inner" [style.opacity]="lightPercent / 100"></div>
                                       <div class="rb-reflection"></div>
                                   </div>
                                   <!-- Outer Glow -->
                                   <div class="rb-glow-outer" [style.opacity]="(lightPercent / 100) * 0.8"></div>
                               </div>
                           </div>
                           
                           <div class="bulb-info">
                               <div class="bi-val">{{lightTargetLux}} Lux</div>
                               <div class="bi-pct">{{lightPercent | number:'1.0-0'}}%</div>
                           </div>
                       </div>
                    </div>

                   <!-- Temp -->
                   <div class="sensor-card glass-panel interactive">
                      <div class="sc-head">
                         <div class="sc-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>
                         </div>
                         <span>Temp</span>
                         <span class="val-badge">{{formatTemp(tempTarget)}}</span>
                      </div>
                      <div class="sc-body" (mousedown)="startTempDrag($event)" (touchstart)="startTempDrag($event)">
                         <div class="circular-control">
                            <svg viewBox="0 0 100 100">
                               <circle cx="50" cy="50" r="45" class="bg-ring"/>
                               <circle cx="50" cy="50" r="45" class="prog-ring"
                                  [attr.stroke-dasharray]="283"
                                  [attr.stroke-dashoffset]="283 - (283 * tempPercent / 100)"/>
                            </svg>
                            <div class="center-temp">{{formatTemp(tempTarget)}}</div>
                         </div>
                      </div>
                   </div>

                   <!-- Curtain -->
                   <div class="sensor-card glass-panel">
                       <div class="sc-head">
                          <div class="sc-icon">
                             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18"/><path d="M12 8a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8z"/><path d="M22 8a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8z"/></svg>
                          </div>
                          <span>Curtain</span>
                          <button class="btn-act" (click)="toggleCurtainWithBackend()">
                             {{curtainOpen ? 'Close' : 'Open'}}
                          </button>
                       </div>
                       <div class="viz-stage curtain-stage">
                          <div class="window-frame-fancy">
                             <div class="window-bg-day"></div>
                             <div class="curtain-fabric-l" [class.shut]="!curtainOpen"></div>
                             <div class="curtain-fabric-r" [class.shut]="!curtainOpen"></div>
                          </div>
                      </div>
                   </div>

                   <!-- Water Leak -->
                   <div class="sensor-card glass-panel" [class.danger]="waterLeak">
                      <div class="sc-head">
                         <div class="sc-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.74 5.88a6 6 0 0 1-5.74 9.17A6 6 0 0 1 6.26 8.57L12 2.69z"/></svg>
                         </div>
                         <span>Water</span>
                         <span class="status-tag" [class.leak]="waterLeak">{{waterLeak ? 'LEAK!' : 'Safe'}}</span>
                      </div>
                      <div class="viz-stage water-stage">
                           <div class="pipe-horz"></div>
                           <div class="pipe-joint"></div>
                           <div class="pipe-vert"></div>
                           <div class="water-drop d1" *ngIf="waterLeak"></div>
                           <div class="water-drop d2" *ngIf="waterLeak"></div>
                           <div class="water-pool" [style.opacity]="waterLeak ? 1 : 0"></div>
                      </div>
                      <button class="test-btn" (click)="toggleWaterLeak()">Simulate Leak</button>
                   </div>
                   
                   <!-- Smoke -->
                   <div class="sensor-card glass-panel" [class.danger]="smokeAlert">
                      <div class="sc-head">
                         <div class="sc-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
                         </div>
                         <span>Smoke</span>
                         <span class="status-tag" [class.leak]="smokeAlert">{{smokeAlert ? 'ALARM!' : 'Normal'}}</span>
                      </div>
                      <div class="viz-stage smoke-stage">
                         <div class="sensor-body-sm">
                            <div class="led-indicator" [class.flash]="smokeAlert"></div>
                         </div>
                         <div class="smoke-cloud" *ngIf="smokeAlert">
                            <div class="particle p1"></div>
                            <div class="particle p2"></div>
                            <div class="particle p3"></div>
                         </div>
                         <div class="ppm-display" [class.high]="smokeAlert">
                            {{smokeAlert ? '1250' : '420'}} <small>PPM</small>
                         </div>
                      </div>
                      <button class="test-btn" (click)="toggleSmokeAlert()">Simulate Smoke</button>
                   </div>
                   
                   <!-- Motion -->
                   <div class="sensor-card glass-panel" [class.warn]="motionAlert">
                      <div class="sc-head">
                         <div class="sc-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                         </div>
                         <span>Motion</span>
                         <span class="status-tag">{{motionAlert ? 'Detected' : 'None'}}</span>
                      </div>
                      <div class="viz-stage motion-stage">
                         <div class="radar-grid">
                            <div class="radar-line-v"></div>
                            <div class="radar-line-h"></div>
                            <div class="radar-circle c1"></div>
                         </div>
                         <div class="radar-sweep" *ngIf="!motionAlert"></div>
                         <div class="target-dot" *ngIf="motionAlert"></div>
                      </div>
                      <button class="test-btn" (click)="toggleMotionAlert()">Simulate Motion</button>
                   </div>
                </div>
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
    .cyber-shell { padding: 20px 40px; max-width: 1600px; margin: 0 auto; }

    /* TOP NAV */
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
    .avatar:first-child { margin-left: 0; }

    .nav-icon-btn.active { color: #f43f5e; border-color: #f43f5e; animation: pulse-red 1.5s infinite; }
    @keyframes pulse-red { 0% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.4); } 70% { box-shadow: 0 0 0 10px rgba(244, 63, 94, 0); } 100% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0); } }

    /* High Visibility Theme Toggle */
    .theme-switch {
        width: 44px; height: 44px;
        background: var(--bg-card);
        border: 2px solid var(--bord); /* Thicker border */
        border-radius: 50%;
        color: var(--pri);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
        display: grid; place-items: center; /* Ensure centered icon */
        position: relative;
        overflow: hidden;
    }
    .theme-switch::before {
        content: ''; position: absolute; inset: 0; background: var(--pri); opacity: 0; transition: opacity .3s;
    }
    .theme-switch:hover {
        transform: scale(1.1);
        box-shadow: 0 0 25px var(--pri);
        border-color: var(--pri);
    }
    .theme-switch:hover svg {
        animation: sun-spin 4s linear infinite;
    }
    @keyframes sun-spin { from { transform: rotate(0deg); } to { transform: rotate(180deg); } }
    
    .theme-switch svg { width: 24px; height: 24px; stroke-width: 2; position: relative; z-index: 2; }

    /* VOICE MODAL */
    .voice-modal { position: fixed; inset: 0; z-index: 200; background: rgba(15, 23, 42, 0.9); backdrop-filter: blur(15px); display: flex; align-items: center; justify-content: center; animation: fadeIn .3s; }
    .vm-content { text-align: center; color: #fff; }
    .vm-icon { width: 80px; height: 80px; background: #f43f5e; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 30px; position: relative; }
    .vm-icon svg { width: 40px; height: 40px; fill: none; stroke: #fff; stroke-width: 2; }
    .vm-pulse { position: absolute; inset: -20px; border: 2px solid #f43f5e; border-radius: 50%; animation: pulse-vm 1.5s infinite; opacity: 0; }
    @keyframes pulse-vm { 0% { transform: scale(0.8); opacity: 1; } 100% { transform: scale(1.5); opacity: 0; } }
    .vm-content h2 { font-size: 2rem; margin-bottom: 10px; font-weight: 300; }
    .vm-content p { color: #94a3b8; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

    /* LAYOUT GRID - REDESIGNED FOR ROOMS FOCUS */
    .cyber-grid { 
        display: grid; 
        grid-template-columns: 1fr 400px; /* Main Area (Rooms) + Sidebar */
        gap: 40px; 
        align-items: start; 
    }
    @media(max-width: 1000px) { .cyber-grid { grid-template-columns: 1fr; } }
    
    .col-main { display: flex; flex-direction: column; gap: 30px; }
    .col-sidebar { display: flex; flex-direction: column; gap: 24px; }

    /* CARDS */
    .card { background: var(--bg-card); border: 1px solid var(--bord); border-radius: 24px; padding: 24px; backdrop-filter: blur(12px); }
    .section-title { font-size: 1rem; color: var(--mut); font-weight: 600; margin-bottom: -10px; }

    /* QUICK ACTION */
    .quick-action { display: flex; flex-direction: column; gap: 20px; }
    .qa-header h3 { margin: 0; font-size: 0.9rem; color: var(--mut); }
    .qa-header p { margin: 4px 0 0; font-size: 1.4rem; font-weight: 700; }
    .qa-content { display: flex; gap: 20px; }
    .qa-weather { background: rgba(0,0,0,0.3); padding: 16px; border-radius: 16px; display: flex; align-items: center; gap: 12px; min-width: 140px; }
    .qa-weather .icon { font-size: 2rem; }
    .qa-weather .info { display: flex; flex-direction: column; }
    .qa-weather .deg { font-size: 1.2rem; font-weight: 700; color: var(--pri); text-shadow: 0 0 10px rgba(34, 211, 238, 0.4); }
    .qa-weather .cond { font-size: 0.8rem; color: var(--mut); }
    
    .qa-buttons { display: flex; gap: 12px; flex: 1; }
    .act-btn { flex: 1; background: rgba(255,255,255,0.03); border: 1px solid var(--bord); border-radius: 16px; color: var(--txt); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 16px; transition: .2s; }
    .act-btn:hover { background: rgba(255,255,255,0.08); }
    .act-btn.active { border-color: var(--pri); box-shadow: 0 0 15px rgba(34, 211, 238, 0.2); }
    .act-btn.security.active .icon-circle { color: var(--pri); text-shadow: 0 0 10px var(--pri); }
    .icon-circle { font-size: 1.5rem; color: var(--mut); }
    .icon-circle svg { width: 32px; height: 32px; stroke: currentColor; fill:none; stroke-width: 1.5; }
    .act-btn span { font-size: 0.8rem; text-align: center; line-height: 1.2; }

    /* ROOMS GRID */
    .rooms-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .room-card { height: 140px; border-radius: 20px; position: relative; overflow: hidden; cursor: pointer; border: 1px solid var(--bord); transition: transform .2s; }
    .room-card:hover { transform: scale(1.02); border-color: var(--pri); }
    .rc-bg { position: absolute; inset: 0; background-size: cover; background-position: center; filter: brightness(0.6); transition: .3s; }
    .room-card:hover .rc-bg { filter: brightness(0.8); scale: 1.05; }
    .rc-overlay { 
        position: absolute; inset: 0; padding: 16px; 
        display: flex; flex-direction: column; justify-content: space-between; 
        background: linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.6) 50%, transparent 100%); 
    }
    .rc-top { display: flex; justify-content: space-between; }
    .rc-icon { background: rgba(255,255,255,0.1); width: 32px; height: 32px; display: grid; place-items: center; border-radius: 50%; backdrop-filter: blur(4px); }
    .rc-bot h3, .rc-bot h4 { 
        margin: 0 0 6px; 
        font-size: 1.3rem;
        font-weight: 700; 
        color: #ffffff !important;      /* FORCE WHITE IN ALL THEMES DO NOT CHANGE */
        text-shadow: 0 2px 4px rgba(0,0,0,0.9);
        letter-spacing: 0.5px;
    }
    .mini-icon { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px); box-shadow: 0 2px 5px rgba(0,0,0,0.3); }
    .mini-icon svg { width: 14px; height: 14px; fill: #fff; }
    .mini-icon.warn { background: rgba(251, 146, 60, 0.9); animation: pulse-warn 1s infinite; }
    .mini-icon.crit { background: rgba(244, 63, 94, 0.9); animation: pulse-crit 0.8s infinite; }
    @keyframes pulse-warn { 0% { box-shadow: 0 0 0 0 rgba(251, 146, 60, 0.7); } 70% { box-shadow: 0 0 0 6px rgba(251, 146, 60, 0); } 100% { box-shadow: 0 0 0 0 rgba(251, 146, 60, 0); } }
    @keyframes pulse-crit { 0% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.7); } 70% { box-shadow: 0 0 0 6px rgba(244, 63, 94, 0); } 100% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0); } }
    .rc-info { 
        display: flex; gap: 10px; 
        font-size: 0.85rem; 
        color: rgba(255,255,255,0.9); /* Brighter info text */
        font-weight: 500;
        text-shadow: 0 1px 2px rgba(0,0,0,0.8);
    }

    /* MIDDLE COL */
    .smart-recs { display: flex; flex-direction: column; gap: 16px; }
    .card-head h4 { margin: 0; font-size: 0.95rem; font-weight: 600; }
    .rec-item { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--bord); }
    .rec-item:last-child { border-bottom: none; }
    .rec-icon { color: var(--pri); font-size: 1.2rem; }
    .rec-text { flex: 1; display: flex; flex-direction: column; }
    .rt-t { font-size: 0.85rem; font-weight: 500; }
    .rt-d { font-size: 0.75rem; color: var(--mut); }

    /* Scenes Visibility Enhancement */
    .scenes-circle-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .scene-node { 
        aspect-ratio: 1; border-radius: 50%; 
        border: 2px solid var(--bord); 
        background: var(--bg-card); 
        color: var(--txt); 
        cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; 
        transition: all .3s cubic-bezier(0.34, 1.56, 0.64, 1); /* Bouncy pop */
        box-shadow: 0 4px 10px rgba(0,0,0,0.05); /* Soft shadow */
    }
    .scene-node:hover { 
        transform: scale(1.05); 
        border-color: var(--pri); 
        box-shadow: 0 8px 20px rgba(0,0,0,0.1); 
    }
    .scene-node.active, .scene-node.active-blue { 
        border-color: var(--pri); 
        background: var(--glass);
        box-shadow: 0 0 20px var(--pri); 
        color: var(--pri); 
        transform: scale(1.05);
    }
    .sn-icon { font-size: 1.8rem; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1)); }
    .sn-lbl { font-size: 0.85rem; font-weight: 600; }


    .cam-preview { padding: 0; position: relative; overflow: hidden; height: 160px; }
    .cam-img { width: 100%; height: 100%; object-fit: cover; opacity: 0.6; }
    .cam-overlay { position: absolute; top: 16px; right: 16px; }
    .sys-badge { background: rgba(0,0,0,0.6); padding: 4px 10px; border-radius: 6px; border: 1px solid var(--pri); font-size: 0.7rem; color: var(--pri); font-weight: 600; }
    .cam-label { position: absolute; bottom: 16px; left: 16px; display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 0.9rem; }
    .live-dot { width: 8px; height: 8px; background: #22c55e; border-radius: 50%; box-shadow: 0 0 8px #22c55e; }

    /* RIGHT COL */
    .chart-donut-wrap { height: 200px; position: relative; }
    .donut-center { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
    .dc-val { font-size: 1.8rem; font-weight: 700; color: var(--pri); text-shadow: 0 0 15px var(--pri); }

    .notif-list-cyber { display: flex; flex-direction: column; gap: 12px; }
    .notif-cy { background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; display: flex; align-items: center; gap: 12px; border: 1px solid transparent; cursor: pointer; }
    .notif-cy:hover { border-color: var(--bord); }
    .nc-icon { width: 32px; height: 32px; background: rgba(255,255,255,0.05); border-radius: 8px; display: grid; place-items: center; color: var(--pri); }
    .nc-icon.alert { color: var(--warn); background: rgba(244, 63, 94, 0.1); }
    .nc-icon svg { width: 18px; height: 18px; stroke: currentColor; fill:none; stroke-width: 2; }
    .nc-content { flex: 1; display: flex; flex-direction: column; }
    .nc-t { font-size: 0.85rem; font-weight: 600; }
    .nc-d { font-size: 0.75rem; color: var(--mut); }
    .nc-arr { color: var(--mut); font-weight: 700; transition: transform .3s; }
    .notif-cy.expanded { background: rgba(255,255,255,0.08); border-color: var(--pri); }
    .notif-cy.expanded .nc-arr { transform: rotate(90deg); color: var(--pri); }

    .notif-detail { margin: -8px 0 12px 12px; padding: 12px; border-left: 2px solid var(--pri); background: rgba(0,0,0,0.2); animation: slideDown 0.3s forwards; }
    .nd-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: #cbd5e1; }
    .nd-val .dim { color: var(--mut); margin: 0 4px; }
    .nd-act { background: var(--pri); border: none; border-radius: 4px; padding: 2px 8px; font-size: 0.7rem; color: #000; font-weight: 700; cursor: pointer; }
    .nd-graph { width: 30px; height: 10px; background: linear-gradient(90deg, transparent, var(--pri)); opacity: 0.5; }

    @keyframes slideDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }

    /* TOGGLE SWITCH (Custom small) */
    .switch { position: relative; display: inline-block; width: 44px; height: 24px; }
    .switch.small { width: 36px; height: 18px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #334155; transition: .4s; border-radius: 34px; }
    .slider:before { position: absolute; content: ""; height: 16px; width: 16px; left: 4px; bottom: 4px; background-color: white; transition: .4s; border-radius: 50%; }
    .switch.small .slider:before { height: 12px; width: 12px; left: 3px; bottom: 3px; }
    input:checked + .slider { background-color: var(--pri); box-shadow: 0 0 10px var(--pri); }
    input:checked + .slider:before { transform: translateX(20px); }
    .switch.small input:checked + .slider:before { transform: translateX(18px); }

    /* --- DETAIL VIEW OVERLAY --- */
    /* --- DETAIL VIEW OVERLAY --- */
    .view-detail-overlay {
       position: fixed; inset: 0; z-index: 9999; /* Ensure top */
       background: rgba(0,0,0,0.6); backdrop-filter: blur(8px);
       display: flex; align-items: center; justify-content: center;
    }
    .detail-container {
       width: 90%; max-width: 1000px; max-height: 90vh; overflow-y: auto;
       background: var(--bg); /* Theme aware */
       border: 1px solid var(--bord); 
       box-shadow: 0 20px 50px -10px rgba(0,0,0,0.5);
       border-radius: 24px; padding: 40px;
       color: var(--txt);
    }
    .detail-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--bord); padding-bottom: 20px; }
    .back-btn { background: none; border: 1px solid var(--mut); color: var(--mut); padding: 8px 16px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: .2s; }
    .back-btn:hover { border-color: var(--pri); color: var(--pri); }
    .back-btn svg { width: 18px; height: 18px; stroke: currentColor; fill:none; }

    /* PRESERVED ANIMATION STYLES (from previous task) */
    .sensor-stack { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; }
    .sensor-card { min-height: 140px; display: flex; flex-direction: column; justify-content: space-between; position: relative; background: rgba(255,255,255,0.03); border-radius: 16px; padding: 20px; border: 1px solid var(--bord); }
    
    .sc-head { display: flex; align-items: center; gap: 12px; font-weight: 600; color: var(--txt); }
    .sc-icon { width: 42px; height: 42px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; display: flex; align-items: center; justify-content: center; color: var(--pri); }
    .val-badge { margin-left: auto; background: rgba(0,0,0,0.2); padding: 4px 8px; border-radius: 8px; font-size: 0.9rem; }
    .status-tag { margin-left: auto; font-size: 0.75rem; padding: 4px 8px; border-radius: 6px; background: rgba(255,255,255,0.1); }
    .status-tag.leak { background: var(--warn); color: #fff; }
    .test-btn { margin-top: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 8px; border-radius: 8px; color: var(--mut); cursor: pointer; font-size: 0.8rem; transition: .2s; }
    .test-btn:hover { background: var(--sec); color: #fff; }

    .range-bar { height: 6px; background: rgba(0,0,0,0.2); border-radius: 4px; position: relative; margin: 20px 0; }
    .range-bar .fill { height: 100%; background: var(--pri); border-radius: 4px; box-shadow: 0 0 10px var(--pri); }
    .range-bar .knob { width: 16px; height: 16px; background: #fff; border-radius: 50%; position: absolute; top: -5px; transform: translateX(-50%); box-shadow: 0 0 10px #fff; }
    
    .circular-control { width: 120px; height: 120px; margin: 0 auto; position: relative; display: flex; align-items: center; justify-content: center; }
    .circular-control svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    .bg-ring { fill: none; stroke: rgba(255,255,255,0.1); stroke-width: 8; }
    .prog-ring { fill: none; stroke: var(--pri); stroke-width: 8; stroke-linecap: round; transition: stroke-dashoffset 0.1s; filter: drop-shadow(0 0 4px var(--pri)); }
    .center-temp { font-size: 1.8rem; font-weight: 700; position: absolute; }

    /* VIZ STAGES (Preserved & Adapted) */
    .viz-stage { 
        height: 120px; width: 100%; 
        background: radial-gradient(circle at center, #1e293b 0%, #020617 100%);
        border: 1px solid rgba(255,255,255,0.08);
        box-shadow: inset 0 0 20px rgba(0,0,0,0.5); 
        border-radius: 12px; margin: 16px 0;
        position: relative; overflow: hidden;
        display: flex; align-items: center; justify-content: center;
    }
    /* Light Beam */
    .light-stage { flex-direction: column; justify-content: flex-start; }
    .lamp-socket { width: 32px; height: 14px; background: #334155; border-radius: 4px 4px 8px 8px; margin-top: 0; position: relative; z-index: 5; }
    .lamp-socket::after { content:''; position: absolute; bottom: -8px; left: 50%; transform: translateX(-50%); width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 0 15px #fff; }
    .light-beam { width: 100%; height: 100%; position: absolute; top: 10px; left: 0; background: radial-gradient(ellipse at top, rgba(34, 211, 238, 0.6) 0%, rgba(34, 211, 238, 0.1) 40%, transparent 80%); filter: blur(8px); mix-blend-mode: screen; pointer-events: none; transition: opacity .3s; }

    /* Curtain */
    .curtain-stage { padding: 0; display: block; }
    .window-frame-fancy { position: absolute; inset: 8px; border: 4px solid #475569; background: #0f172a; overflow: hidden; }
    .window-bg-day { position: absolute; inset: 0; background: linear-gradient(180deg, #1e1b4b 0%, #312e81 100%); opacity: 0.8; }
    .curtain-fabric-l, .curtain-fabric-r { position: absolute; top: 0; bottom: 0; width: 50%; background: repeating-linear-gradient(90deg, #334155, #334155 4px, #1e293b 4px, #1e293b 8px); transition: transform 1.2s cubic-bezier(0.22, 1, 0.36, 1); z-index: 2; }
    .curtain-fabric-l { left: 0; transform-origin: left; } .curtain-fabric-r { right: 0; transform-origin: right; }
    .shut { transform: scaleX(1); } .curtain-fabric-l:not(.shut) { transform: scaleX(0.1); } .curtain-fabric-r:not(.shut) { transform: scaleX(0.1); }

    /* Water */
    .water-stage { display: block; }
    .pipe-horz { position: absolute; top: 30px; left: 0; right: 45%; height: 18px; background: linear-gradient(to bottom, #94a3b8, #475569); border-radius: 0 8px 8px 0; }
    .pipe-joint { position: absolute; top: 24px; right: 45%; width: 28px; height: 30px; background: linear-gradient(135deg, #64748b, #334155); border-radius: 6px; z-index: 2; }
    .pipe-vert { position: absolute; top: 40px; right: 46.5%; width: 14px; height: 40px; background: linear-gradient(to right, #475569, #94a3b8, #475569); z-index: 1; }
    .water-drop { width: 10px; height: 10px; background: #22d3ee; border-radius: 0 50% 50% 50%; transform: rotate(45deg); position: absolute; top: 75px; right: 47%; opacity: 0; box-shadow: 0 0 10px #22d3ee; }
    .d1 { animation: drop-fall 1.5s infinite ease-in; } .d2 { animation: drop-fall 1.5s 0.75s infinite ease-in; }
    .water-pool { position: absolute; bottom: 8px; left: 10%; right: 10%; height: 6px; background: #22d3ee; filter: blur(6px); border-radius: 50%; transform: scaleX(0); transition: transform 0.5s; opacity: 0.6; }
    .sensor-card.danger .water-pool { transform: scaleX(1); animation: ripple 2s infinite; }

    /* Smoke */
    .smoke-stage { background: radial-gradient(circle at center, #44403c, #1c1917); }
    .sensor-body-sm { width: 56px; height: 56px; background: linear-gradient(135deg, #57534e, #292524); border-radius: 50%; border: 1px solid rgba(255,255,255,0.1); position: relative; z-index: 5; display:grid; place-items:center; }
    .led-indicator { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 8px #22c55e; }
    .led-indicator.flash { background: #ef4444; animation: blink-fast 0.2s infinite; }
    .smoke-cloud { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
    .particle { position: absolute; background: radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%); border-radius: 50%; filter: blur(5px); animation: smoke-float 4s infinite linear; }
    .p1 { width: 100px; height: 100px; left: 10%; top: 50%; } .p2 { width: 80px; height: 80px; left: 50%; top: 40%; animation-delay: 1.5s; } .p3 { width: 90px; height: 90px; left: 30%; top: 60%; animation-delay: 3s; }
    .ppm-display { position: absolute; bottom: 10px; font-family: 'Courier New', monospace; color: rgba(255,255,255,0.4); font-size: 0.75rem; letter-spacing: 2px; }
    .ppm-display.high { color: #fecaca; text-shadow: 0 0 15px #ef4444; }

    /* Motion */
    .motion-stage { background: radial-gradient(circle at center, #0f172a 0%, #000 100%); }
    .radar-grid { position: absolute; width: 100%; height: 100%; opacity: 0.3; }
    .radar-line-v { position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: var(--pri); }
    .radar-line-h { position: absolute; top: 50%; left: 0; right: 0; height: 1px; background: var(--pri); }
    .radar-circle { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); border: 1px solid var(--pri); border-radius: 50%; } .c1 { width: 90px; height: 90px; }
    .radar-sweep { position: absolute; width: 180px; height: 180px; background: conic-gradient(from 0deg, transparent 240deg, rgba(34, 211, 238, 0.1) 320deg, rgba(34, 211, 238, 0.6) 360deg); border-radius: 50%; animation: radar-spin 2.5s linear infinite; mix-blend-mode: screen; }
    .target-dot { width: 10px; height: 10px; background: var(--warn); border-radius: 50%; position: absolute; top: 35px; left: 75%; box-shadow: 0 0 15px var(--warn); animation: pulse-target 1s infinite; }

    @keyframes drop-fall { 0% { top: 80px; opacity: 1; transform: scale(1) rotate(-45deg); } 100% { top: 100%; opacity: 0; transform: scale(0.5) rotate(-45deg); } }
    @keyframes ripple { 0%, 100% { opacity: 0.5; transform: scaleX(0.9); } 50% { opacity: 1; transform: scaleX(1); } }
    @keyframes blink-fast { 50% { opacity: 0.3; } }
    @keyframes smoke-float { 0% { transform: translateY(0) scale(1); opacity: 0.3; } 50% { opacity: 0.6; } 100% { transform: translateY(-30px) scale(1.5); opacity: 0; } }
    @keyframes radar-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse-target { 0% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.5); opacity: 0.5; } 100% { transform: scale(1); opacity: 1; } }

    /* Analytics Section */
    .sensor-analytics-section {
        grid-column: 1 / -1; margin-top: 20px;
        background: var(--bg-card); border: 1px solid var(--bord);
        border-radius: 20px; padding: 24px;
        backdrop-filter: blur(10px);
    }
    .sa-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .sa-header h3 { margin: 0; font-size: 1.1rem; }
    .sa-filters { display: flex; gap: 8px; background: rgba(0,0,0,0.2); padding: 4px; border-radius: 12px; }
    .filter-btn { background: transparent; border: none; color: var(--mut); padding: 6px 16px; border-radius: 8px; cursor: pointer; font-size: 0.8rem; transition: .2s; }
    .filter-btn.active { background: var(--bg); color: var(--pri); font-weight: 600; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    
    .sa-content { display: flex; gap: 30px; flex-wrap: wrap; }
    .sa-chart-container { flex: 2; min-width: 300px; height: 320px; background: rgba(255,255,255,0.02); border-radius: 16px; padding: 16px; position: relative; }
    .sa-table-container { flex: 1; min-width: 300px; height: 320px; overflow: hidden; display: flex; flex-direction: column; }
    .sa-table-container h4 { margin: 0 0 12px; font-size: 0.95rem; color: var(--mut); }
    
    .table-scroll { flex: 1; overflow-y: auto; }
    .cyber-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .cyber-table th { text-align: left; padding: 10px; color: var(--mut); font-weight: 500; position: sticky; top: 0; background: var(--bg-card); z-index: 10; }
    .cyber-table td { padding: 10px; border-bottom: 1px solid var(--bord); color: var(--txt); }
    .cyber-table .crit { color: var(--warn); font-weight: 700; }
    .cyber-table .warn { color: #facc15; }
    .status-pill { background: rgba(255,255,255,0.05); padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; }

    @media (max-width: 1000px) {
        .cyber-grid { grid-template-columns: 1fr; }
        .col-left, .col-mid, .col-right { grid-column: auto; }
    }

    /* --- LIGHT THEME OVERRIDES --- */
    .cyber-shell[data-theme='light'] {
        background-color: #f8fafc;
        color: #1e293b;
    }
    .cyber-shell[data-theme='light'] .section-title {
        color: #0f172a;
        font-weight: 700;
        text-shadow: none;
    }
    .cyber-shell[data-theme='light'] .qa-box {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
        color: #1e293b;
    }
    .cyber-shell[data-theme='light'] .qa-btn {
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;
    }
    .cyber-shell[data-theme='light'] .qa-btn:hover {
        background: #e2e8f0;
        color: #0f172a;
    }
    .cyber-shell[data-theme='light'] .room-card {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
    }
    .cyber-shell[data-theme='light'] .rc-name {
        color: #0f172a;
        text-shadow: none;
    }
    .cyber-shell[data-theme='light'] .rc-stat {
        color: #475569;
    }
    .cyber-shell[data-theme='light'] .rec-item {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }
    .cyber-shell[data-theme='light'] .rt-t {
        color: #0f172a;
    }
    .cyber-shell[data-theme='light'] .rt-d {
        color: #64748b;
    }
    .cyber-shell[data-theme='light'] .scene-node {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #334155;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    }
    .cyber-shell[data-theme='light'] .scene-node.active {
        background: #e0f2fe;
        border-color: #0ea5e9;
        color: #0284c7;
        box-shadow: 0 0 15px rgba(14, 165, 233, 0.2);
    }
    .cyber-shell[data-theme='light'] .energy-card {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    }
    .cyber-shell[data-theme='light'] .card-head h4 {
        color: #0f172a;
        text-shadow: none;
    }
    .cyber-shell[data-theme='light'] .notif-cy {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        margin-bottom: 8px;
    }
    .cyber-shell[data-theme='light'] .notif-cy:hover {
        background: #f8fafc;
        border-color: #94a3b8;
    }
    .cyber-shell[data-theme='light'] .nc-t {
        color: #0f172a;
        font-weight: 600;
    }
    .cyber-shell[data-theme='light'] .nc-d {
        color: #475569;
    }
    .cyber-shell[data-theme='light'] .nc-arr {
        color: #94a3b8;
    }
    .cyber-shell[data-theme='light'] .glass-panel {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        color: #334155;
    }
    .cyber-shell[data-theme='light'] .nd-val {
        color: #0f172a;
    }
    .cyber-shell[data-theme='light'] .dim {
        color: #94a3b8;
    }
    .cyber-shell[data-theme='light'] .nav-left {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }
    .cyber-shell[data-theme='light'] .nav-link {
        color: #475569;
    }
    .cyber-shell[data-theme='light'] .nav-link:hover,
    .cyber-shell[data-theme='light'] .nav-link.active {
        color: #0891b2;
        text-shadow: none;
    }
    .cyber-shell[data-theme='light'] .nav-icon-btn {
        color: #475569;
    }
    
    /* Weather Row Styles */
    .weather-row {
        display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px;
        margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px;
    }
    .wr-item {
        display: flex; flex-direction: column; align-items: center; min-width: 40px;
    }
    .wr-d { font-size: 0.7rem; color: var(--mut); }
    .wr-i { font-size: 1.2rem; margin: 2px 0; }
    .wr-t { font-size: 0.8rem; font-weight: 600; }

    /* LIQUID WIDGET STYLES */
    .energy-card {
        background: radial-gradient(circle at center, #2e1065 0%, #0f172a 100%) !important;
        border: 1px solid rgba(255,255,255,0.1) !important;
    }

    .liquid-bg { position: absolute; inset: 0; display: grid; place-items: center; }
    .blob {
        position: absolute;
        border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%;
        filter: blur(8px);
        opacity: 0.8;
        animation: blob-float 8s infinite linear;
    }
    .b1 { 
        width: 240px; height: 240px; 
        background: linear-gradient(135deg, #ec4899, #db2777); 
        animation-duration: 10s;
        opacity: 0.6;
    }
    .b2 { 
        width: 220px; height: 220px; 
        background: linear-gradient(135deg, #a855f7, #7c3aed); 
        animation-duration: 8s;
        animation-direction: reverse;
        opacity: 0.7;
    }
    .b3 { 
        width: 200px; height: 200px; 
        background: linear-gradient(135deg, #f43f5e, #be123c); 
        animation-duration: 12s;
        opacity: 0.5;
    }

    .glass-circle {
        width: 180px; height: 180px;
        background: rgba(15, 23, 42, 0.6); /* Semi-transparent dark */
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        z-index: 10;
        border: 1px solid rgba(255,255,255,0.1);
        box-shadow: 0 0 20px rgba(0,0,0,0.3);
    }

    .energy-values { display: flex; align-items: center; gap: 16px; }
    .ev-item { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .ev-num { font-size: 2.2rem; font-weight: 700; color: #fff; line-height: 1; letter-spacing: -1px; }
    .ev-lbl { font-size: 0.7rem; text-transform: uppercase; color: rgba(255,255,255,0.6); letter-spacing: 1px; font-weight: 500; }
    
    .ev-divider { width: 1px; height: 40px; background: rgba(255,255,255,0.2); }


    /* REALISTIC BULB STYLES */
    .bulb-card { min-height: 280px !important; }
    .bulb-stage-wrapper { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; position: relative; padding: 20px 0; }
    
    .bulb-interactive-area {
        position: relative; width: 220px; height: 220px; display: grid; place-items: center;
        cursor: pointer;
    }
    
    /* SVG Ring */
    .bulb-slider-ring {
        position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; /* Let clicks pass to container */
    }
    .bs-track { fill: none; stroke: rgba(255,255,255,0.05); stroke-width: 6; }
    .bs-progress { 
        fill: none; stroke: var(--pri); stroke-width: 6; stroke-linecap: round; 
        transition: stroke-dashoffset 0.1s; filter: drop-shadow(0 0 4px var(--pri)); 
    }
    .bs-knob {
        fill: #fff; filter: drop-shadow(0 0 5px #fff); transition: cy 0.1s, cx 0.1s;
    }

    /* Bulb Structure */
    .realistic-bulb {
        width: 100px; height: 140px; position: relative; display: flex; flex-direction: column; align-items: center;
    }

    /* Wire entering top */
    .rb-wire { width: 4px; height: 20px; background: #57534e; margin-bottom: -2px; }

    /* Metallic Socket */
    .rb-socket {
        width: 40px; height: 35px;
        background: linear-gradient(90deg, #78716c, #e7e5e4, #57534e);
        border-radius: 4px 4px 10px 10px;
        position: relative; z-index: 5;
        box-shadow: inset 0 -2px 5px rgba(0,0,0,0.5);
    }
    /* Ribs on socket */
    .rb-socket::after {
        content: ''; position: absolute; top: 8px; left: 0; right: 0; height: 1px;
        background: rgba(0,0,0,0.3); box-shadow: 0 4px 0 rgba(0,0,0,0.3), 0 8px 0 rgba(0,0,0,0.3);
    }

    /* The Glass Globe */
    .rb-glass {
        width: 100px; height: 100px;
        border-radius: 50%;
        background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.1), rgba(255,255,255,0.05) 40%, rgba(255,255,255,0) 70%);
        box-shadow: inset 0 -5px 10px rgba(0,0,0,0.2), inset 0 2px 10px rgba(255,255,255,0.2), 0 5px 15px rgba(0,0,0,0.3);
        position: relative; margin-top: -10px; z-index: 4;
        display: grid; place-items: center;
        border: 1px solid rgba(255,255,255,0.1);
        backdrop-filter: blur(1px);
    }
    
    /* Filament */
    .rb-filament {
        width: 20px; height: 20px; border: 1px solid rgba(255,255,255,0.3);
        border-top: none; border-radius: 0 0 20px 20px;
        position: absolute; top: 20%;
    }
    
    /* Inner Glow (variable) */
    .rb-glow-inner {
        position: absolute; inset: 0; border-radius: 50%;
        background: radial-gradient(circle, #fff 10%, #fef3c7 40%, rgba(253, 186, 116, 0.4) 100%);
        filter: blur(10px); mix-blend-mode: hard-light; transition: opacity 0.2s;
    }
    
    /* Outer Glow (surrounding) */
    .rb-glow-outer {
        position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
        width: 200px; height: 200px; border-radius: 50%;
        background: radial-gradient(circle, rgba(253, 186, 116, 0.3) 0%, transparent 70%);
        pointer-events: none; mix-blend-mode: screen; transition: opacity 0.2s;
    }

    /* Reflection */
    .rb-reflection {
        position: absolute; top: 15%; right: 20%;
        width: 15px; height: 8px; border-radius: 50%;
        background: rgba(255,255,255,0.6);
        transform: rotate(-45deg); filter: blur(1px);
    }

    .bulb-info {
        margin-top: 16px; text-align: center;
    }
    .bi-val { font-size: 1.2rem; font-weight: 700; color: var(--pri); }
    .bi-pct { font-size: 0.8rem; color: var(--mut); }

  `]
})
export class HomeComponent implements OnInit, OnDestroy, AfterViewInit {
  theme$ = this.themeService.theme$;
  loading = false;
  currentDate = new Date();
  tempUnit: 'C' | 'F' = 'C';

  // Cyber States
  securityArmed = false;
  ovenActive = false;
  evCharging = false;
  goodMode = false;
  cinemaMode = false;

  moodLighting = false;
  expandedNotifId: string | null = null;
  isListening = false;
  showVoiceModal = false;

  // DASHBOARD DATA
  notifications: any[] = [];
  energyStats: EnergyStatsDto[] = [];
  recommendations: RecommendationDto[] = [];
  weather7Days: any[] = [];
  currentWeather: any = { icon: '☀️', temp: 0, desc: 'Loading' };

  // Rooms and Sensor States have been moved below to support Smart Notification logic
  currentUser$ = this.authService.currentUser$;

  private subs = new Subscription();

  constructor(
    private api: DashboardApiService,
    public themeService: ThemeService,
    private route: ActivatedRoute,
    private ngZone: NgZone,
    private router: Router,
    private authService: AuthService,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.reloadAll();
    this.loadRecommendations();
    this.generateNotifications(); // Enable mock generation for UI demo

    // Load Prefs
    this.subs.add(this.authService.getPreferences().subscribe(prefs => {
      if (prefs?.tempUnit) this.tempUnit = prefs.tempUnit;
    }));

    // Load Dashboard Data
    // Load Dashboard Data
    this.getWeatherData(); // Fetch live weather
    this.subs.add(this.api.getNotifications().subscribe(n => {
      // Backend'den gelen gerçek verileri kullan
      this.notifications = n;
    }));
    this.subs.add(this.api.getEnergyStats().subscribe(e => {
      this.energyStats = e;
      this.calculateEnergyTotals();
    }));
  }

  // Energy Totals for Liquid Widget
  totalKwh = 0;
  estimatedCost = 0;

  calculateEnergyTotals() {
    // Sum up all values from the stats
    this.totalKwh = this.energyStats.reduce((acc, curr) => acc + curr.value, 0);
    // Simple mock calculation: average $0.18 per kWh
    this.estimatedCost = Math.round(this.totalKwh * 0.18);
  }

  ngAfterViewInit() {
    // Listen to theme changes to update chart colors
    this.subs.add(this.theme$.subscribe(theme => {
      setTimeout(() => this.initHistoryChart(theme), 50);
    }));
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  loadRecommendations() {
    this.subs.add(this.api.getRecommendations().subscribe(recs => {
      this.recommendations = recs;
    }));
  }

  toggleRec(rec: RecommendationDto, event: any) {
    const newState = event.target.checked;
    // Optimistic Update
    rec.isActive = newState;

    this.api.toggleRecommendation(rec.id, newState).subscribe({
      error: () => {
        // Revert on error
        rec.isActive = !newState;
      }
    });

    if (rec.id === 'rec_blinds') {
      // Sync local state if exist
      this.curtainOpen = !newState;
    }
  }

  formatTemp(celsius: number): string {
    if (this.tempUnit === 'F') {
      return Math.round((celsius * 9 / 5) + 32) + '°F';
    }
    return Math.round(celsius) + '°C';
  }

  getWeatherData() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=39.9334&longitude=32.8597&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto';
    this.http.get(url).subscribe((data: any) => {
      // Current
      const currentCode = data.current.weather_code;
      this.currentWeather = {
        temp: Math.round(data.current.temperature_2m),
        icon: this.getWeatherIcon(currentCode),
        desc: this.getWeatherDesc(currentCode)
      };

      // Daily
      this.weather7Days = data.daily.time.map((t: string, i: number) => {
        const d = new Date(t);
        const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
        const min = Math.round(data.daily.temperature_2m_min[i]);
        const max = Math.round(data.daily.temperature_2m_max[i]);
        const code = data.daily.weather_code[i];
        return {
          day: dayName,
          icon: this.getWeatherIcon(code),
          temp: Math.round((min + max) / 2) // Avg temp
        };
      }).slice(0, 7);
    });
  }

  getWeatherIcon(code: number): string {
    if (code === 0) return '☀️';
    if (code >= 1 && code <= 3) return '⛅';
    if (code >= 45 && code <= 48) return '🌫️';
    if (code >= 51 && code <= 67) return '🌧️';
    if (code >= 71 && code <= 77) return '❄️';
    if (code >= 80 && code <= 82) return '🌧️';
    if (code >= 95) return '⚡';
    return '☀️';
  }

  getWeatherDesc(code: number): string {
    if (code === 0) return 'Sunny';
    if (code >= 1 && code <= 3) return 'Partly Cloudy';
    if (code >= 45 && code <= 48) return 'Foggy';
    if (code >= 51 && code <= 67) return 'Rainy';
    if (code >= 71 && code <= 77) return 'Snowy';
    if (code >= 80 && code <= 82) return 'Showers';
    if (code >= 95) return 'Thunderstorm';
    return 'Clear';
  }

  rooms: RoomVM[] = [
    {
      id: '1', name: 'Garage', subtitle: 'Vehicle & Door Control', imageUrl: 'https://images.unsplash.com/photo-1551522435-a13afa10f103?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
      temp: 18, humidity: 40, motion: true, smoke: false, leak: false, lights: true, curtainOpen: false, doorLocked: true
    },
    {
      id: '3', name: 'Living Room', subtitle: 'Guest & Event', imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=600&q=80',
      temp: 24, humidity: 45, motion: true, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
    },
    {
      id: '2', name: 'Sitting Room', subtitle: 'Daily Life', imageUrl: 'https://images.unsplash.com/photo-1616047006789-b7af5afb8c20?auto=format&fit=crop&w=600&q=80',
      temp: 23, humidity: 42, motion: false, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
    },
    {
      id: '6', name: 'Kitchen', subtitle: 'Dining & Security', imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80',
      temp: 25, humidity: 60, motion: true, smoke: false, leak: true, lights: true, curtainOpen: true, doorLocked: false
    },
    {
      id: '4', name: 'Bedroom', subtitle: 'Rest', imageUrl: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=600&q=80',
      temp: 21, humidity: 35, motion: false, smoke: false, leak: false, lights: false, curtainOpen: false, doorLocked: true
    },
    {
      id: '5', name: 'Kids Room', subtitle: 'Play & Sleep', imageUrl: 'https://plus.unsplash.com/premium_photo-1684164600683-6ecb6c9c0eb7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MXx8a2lkcyUyMHJvb218ZW58MHx8MHx8fDA%3D',
      temp: 22, humidity: 45, motion: true, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
    },
    {
      id: '7', name: 'Bathroom', subtitle: 'Hygiene', imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80',
      temp: 24, humidity: 80, motion: false, smoke: false, leak: false, lights: false, curtainOpen: false, doorLocked: false
    },
    {
      id: '8', name: 'Hallway', subtitle: 'Passage', imageUrl: 'https://plus.unsplash.com/premium_photo-1676321046448-e491b205c21c?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MXx8aGFsbHdheXxlbnwwfHwwfHx8MA%3D%3D',
      temp: 20, humidity: 30, motion: true, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: true
    }
  ];

  selectedRoom: RoomVM | null = null;
  devices: DeviceDto[] = [];


  // Charts
  @ViewChild('sensorHistoryChart') sensorHistoryCanvas?: ElementRef<HTMLCanvasElement>;
  historyChart?: Chart;

  // Sensor States (Defaults or Active Room Proxies)
  lightTargetLux = 500;
  lightPercent = 50;
  lightPercentProxy = 50;
  tempTarget = 22;
  tempPercent = 50;
  curtainOpen = true;
  curtainTargetPos = 100;
  waterLeak = false;
  smokeAlert = false;
  motionAlert = false;

  draggingLight = false;
  draggingTemp = false;

  // Analytics
  chartFilter = '24h';


  alarmHistory = [
    { time: '10:42 AM', room: 'Kitchen', type: 'Crit', alert: 'Smoke', status: 'Resolved' },
    { time: '09:15 AM', room: 'Living Room', type: 'Warn', alert: 'Motion', status: 'Ack' },
    { time: 'Yesterday', room: 'Garage', type: 'Warn', alert: 'Door Unlocked', status: 'Fixed' },
    { time: 'Yesterday', room: 'Bathroom', type: 'Crit', alert: 'Water Leak', status: 'Resolved' },
    { time: 'Mon', room: 'Bedroom', type: 'Info', alert: 'Temp > 26', status: 'Auto' },
  ];

  // ... existing fields ...

  toggleTheme() { this.themeService.toggleTheme(); }

  logout() {
    this.authService.logout();
  }

  resolveUrl(url?: string): string | undefined {
    if (!url) return undefined;
    // If starts with http, return as is
    if (url.startsWith('http')) return url;
    // else prepend base
    return `http://localhost:5084${url}`;
  }

  selectRoom(r: RoomVM) {
    this.selectedRoom = r;
    // Sync global vars to this room's state
    this.lightPercent = r.lights ? 80 : 0;
    this.curtainOpen = r.curtainOpen;
    this.curtainTargetPos = r.curtainOpen ? 100 : 0;
    this.tempTarget = r.temp;
    this.waterLeak = r.leak;
    this.smokeAlert = r.smoke;
    this.motionAlert = r.motion;
    // Re-init chart?
  }

  clearSelection() {
    this.selectedRoom = null;
    this.generateNotifications(); // Update list on exit
  }

  // ... reloadAll ...


  // Real-time Notification Logic
  generateNotifications() {
    const newNotifs: any[] = [];

    this.rooms.forEach(r => {
      if (r.motion) {
        newNotifs.push({
          id: 'mot-' + r.id,
          icon: 'motion',
          title: 'Motion Detected',
          desc: `Movement in ${r.name}`,
          time: 'Now',
          isAlert: true
        });
      }
      if (r.smoke) {
        newNotifs.push({
          id: 'smk-' + r.id,
          icon: 'smoke',
          title: 'Smoke Alert',
          desc: `Smoke detected in ${r.name}!`,
          time: 'Critical',
          isAlert: true
        });
      }
      if (r.leak) {
        newNotifs.push({
          id: 'leak-' + r.id,
          icon: 'water',
          title: 'Water Leak',
          desc: `Leak detected in ${r.name}`,
          time: 'Now',
          isAlert: true
        });
      }
      if (r.temp > 28) {
        newNotifs.push({
          id: 'tmp-' + r.id,
          icon: 'temp',
          title: 'High Temp',
          desc: `${r.name} reached ${r.temp}°C`,
          time: 'Now',
          isAlert: false
        });
      }
      if (!r.doorLocked && (r.id === '1' || r.id === '6')) { // Specific logic for Garage/Kitchen?
        newNotifs.push({
          id: 'door-' + r.id,
          icon: 'lock_open',
          title: 'Door Unlocked',
          desc: `${r.name} door is unlocked`,
          time: 'Warning',
          isAlert: false
        });
      }
    });

    // Update the Notifications List (merged with existing or replacing?)
    // For now, let's prepend them to any existing API notifs or just replace.
    // The user wants: "only show those from sensors". So let's replace.
    // Sort notifications: Alerts first
    this.notifications = newNotifs.sort((a, b) => (a.isAlert === b.isAlert) ? 0 : a.isAlert ? -1 : 1);
  }

  // Allow toggling sensors in Room Detail to update the state
  toggleSmoke() {
    if (this.selectedRoom) {
      this.selectedRoom.smoke = !this.selectedRoom.smoke;
      this.smokeAlert = this.selectedRoom.smoke;
      this.generateNotifications();
    }
  }

  toggleLeak() {
    if (this.selectedRoom) {
      this.selectedRoom.leak = !this.selectedRoom.leak;
      this.waterLeak = this.selectedRoom.leak;
      this.generateNotifications();
    }
  }



  reloadAll() {
    this.loading = true;
    setTimeout(() => this.loading = false, 500);
  }

  triggerScene(mode: string) {
    if (mode === 'Good') {
      this.goodMode = !this.goodMode;
      this.cinemaMode = false;
      this.moodLighting = false;
    }
    if (mode === 'Cinema') {
      this.cinemaMode = !this.cinemaMode;
      this.goodMode = false;
      this.moodLighting = false;
    }
    if (mode === 'Mood') {
      this.moodLighting = !this.moodLighting;
      this.goodMode = false;
      this.cinemaMode = false;

      // Simulate mood effect
      if (this.moodLighting) {
        this.lightPercent = 30; // Dim lights
        this.curtainOpen = false; // Close curtains
      } else {
        this.lightPercent = 80; // Restore lights
        this.curtainOpen = true; // Open curtains
      }
      this.curtainTargetPos = this.curtainOpen ? 100 : 0;
      this.lightPercentProxy = this.lightPercent;
    }

    // Redirect to Scenes page if activated
    if (this.goodMode || this.cinemaMode || this.moodLighting) {
      setTimeout(() => this.router.navigate(['/scenes']), 300); // Small delay for visual feedback
    }
  }



  setFilter(f: string) {
    this.chartFilter = f;
    // Simulate data update
    this.initHistoryChart();
  }


  initHistoryChart(theme: 'light' | 'dark' = 'dark') {
    if (!this.sensorHistoryCanvas) return;
    const canvas = this.sensorHistoryCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (this.historyChart) this.historyChart.destroy();

    // Data Generation (Smooth Curves)
    const points = this.chartFilter === '12h' ? 12 : (this.chartFilter === '24h' ? 24 : 48);
    const labels = [];
    const data1 = []; // Cold (Blue)
    const data2 = []; // Warm (Orange)
    const data3 = []; // Purple

    for (let i = 0; i < points; i++) {
      labels.push(i + 'h');
      // Create some organic looking waves
      data1.push(20 + Math.sin(i * 0.5) * 5 + Math.random() * 2);
      data2.push(25 + Math.cos(i * 0.4) * 6 + Math.random() * 3);
      data3.push(18 + Math.sin(i * 0.3 + 2) * 4 + Math.random() * 2);
    }

    // Colors based on theme
    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? '#94a3b8' : '#64748b';

    // Gradients
    const gradBlue = ctx.createLinearGradient(0, 0, 0, 400);
    gradBlue.addColorStop(0, isDark ? 'rgba(34, 211, 238, 0.4)' : 'rgba(34, 211, 238, 0.6)');
    gradBlue.addColorStop(1, 'rgba(34, 211, 238, 0)');

    const gradOrange = ctx.createLinearGradient(0, 0, 0, 400);
    gradOrange.addColorStop(0, isDark ? 'rgba(251, 146, 60, 0.4)' : 'rgba(251, 146, 60, 0.6)');
    gradOrange.addColorStop(1, 'rgba(251, 146, 60, 0)');

    const gradPurple = ctx.createLinearGradient(0, 0, 0, 400);
    gradPurple.addColorStop(0, isDark ? 'rgba(167, 139, 250, 0.4)' : 'rgba(167, 139, 250, 0.6)');
    gradPurple.addColorStop(1, 'rgba(167, 139, 250, 0)');

    this.historyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Living Room',
            data: data2,
            borderColor: '#fb923c', // Orange
            backgroundColor: gradOrange,
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 6
          },
          {
            label: 'Kitchen',
            data: data3,
            borderColor: '#a78bfa', // Purple
            backgroundColor: gradPurple,
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 6
          },
          {
            label: 'Bedroom',
            data: data1,
            borderColor: '#22d3ee', // Cyan
            backgroundColor: gradBlue,
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: true,
            labels: {
              color: textColor,
              font: { family: 'Outfit', size: 10 },
              usePointStyle: true,
              boxWidth: 8
            }
          },
          tooltip: {
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.8)' : 'rgba(255, 255, 255, 0.9)',
            titleColor: isDark ? '#f8fafc' : '#0f172a',
            bodyColor: isDark ? '#cbd5e1' : '#334155',
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
            borderWidth: 1,
            padding: 10,
            displayColors: true,
            usePointStyle: true
          }
        },
        scales: {
          x: {
            display: true,
            grid: { display: false },
            ticks: { color: textColor, font: { size: 10 }, maxTicksLimit: 6 }
          },
          y: {
            display: true,
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 10 }, stepSize: 5 }
          }
        }
      }
    });
  }

  toggleNotif(id: string) {
    this.expandedNotifId = this.expandedNotifId === id ? null : id;
  }

  getNotifById(id: string) {
    return this.notifications.find(n => n.id === id);
  }

  // --- VOICE CONTROL ---
  startVoiceControl() {
    console.log('ğŸ¤ Mikrofon tÄ±klandÄ±');

    // EÄŸer zaten dinliyorsa durdur
    if (this.isListening) {
      this.stopListening();
      return;
    }

    // TarayÄ±cÄ± desteÄŸi kontrolÃ¼
    const w = window as any;
    const SpeechRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Ses kontrolÃ¼ bu tarayÄ±cÄ±da desteklenmiyor. Chrome veya Edge kullanÄ±n.');
      return;
    }

    // Yeni recognition oluÅŸtur
    const recognition = new SpeechRecognition();
    recognition.lang = 'tr-TR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    // UI'yi gÃ¶ster
    this.isListening = true;
    this.showVoiceModal = true;
    console.log('ğŸ”´ Dinleme baÅŸladÄ±');

    // BaÅŸlama eventi
    recognition.onstart = () => {
      console.log('âœ… Ses tanÄ±ma aktif');
    };

    // SonuÃ§ eventi
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript.toLowerCase().trim();
      console.log('ğŸ—£ï¸ AlgÄ±lanan:', transcript);

      this.ngZone.run(() => {
        this.processVoiceCommand(transcript);
      });
    };

    // Hata eventi
    recognition.onerror = (event: any) => {
      console.error('âŒ Ses hatasÄ±:', event.error);
      this.ngZone.run(() => {
        this.stopListening();
        if (event.error === 'not-allowed') {
          alert('Mikrofon izni gerekli. LÃ¼tfen tarayÄ±cÄ± ayarlarÄ±ndan mikrofon eriÅŸimini aÃ§Ä±n.');
        }
      });
    };

    // BitiÅŸ eventi
    recognition.onend = () => {
      console.log('ğŸ”´ Ses tanÄ±ma bitti');
      // Modal'Ä± hemen kapatma, sadece log yaz
    };

    // BaÅŸlat
    try {
      recognition.start();
    } catch (error) {
      console.error('âŒ BaÅŸlatma hatasÄ±:', error);
      this.stopListening();
    }
  }

  private stopListening() {
    this.isListening = false;
    this.showVoiceModal = false;
    console.log('â¹ï¸ Dinleme durduruldu');
  }

  private processVoiceCommand(command: string) {
    console.log('ğŸ” Komut iÅŸleniyor:', command);

    // Oda eÅŸleÅŸtirmeleri
    const roomMap = [
      { words: ['salon'], room: { id: '3', name: 'Salon' } },
      { words: ['mutfak'], room: { id: '6', name: 'Mutfak' } },
      { words: ['oturma'], room: { id: '2', name: 'Oturma OdasÄ±' } },
      { words: ['yatak'], room: { id: '4', name: 'Yatak OdasÄ±' } },
      { words: ['Ã§ocuk'], room: { id: '5', name: 'Ã‡ocuk OdasÄ±' } },
      { words: ['banyo'], room: { id: '7', name: 'Banyo' } },
      { words: ['koridor'], room: { id: '8', name: 'Koridor' } },
      { words: ['otopark', 'garaj'], room: { id: '1', name: 'Otopark' } }
    ];

    // Oda arama
    for (const mapping of roomMap) {
      for (const word of mapping.words) {
        if (command.includes(word)) {
          const room = this.rooms.find(r => r.id === mapping.room.id);
          if (room) {
            console.log(`âœ… Oda bulundu: ${mapping.room.name}`);
            this.selectRoom(room);
            // BaÅŸarÄ±lÄ± olduÄŸunda modal'Ä± kapat
            setTimeout(() => this.stopListening(), 1000);
            return;
          }
        }
      }
    }

    // Sayfa navigasyonu
    if (command.includes('senaryo')) {
      this.router.navigate(['/scenes']);
      setTimeout(() => this.stopListening(), 1000);
      return;
    }
    if (command.includes('gÃ¼venlik')) {
      this.router.navigate(['/security']);
      setTimeout(() => this.stopListening(), 1000);
      return;
    }
    if (command.includes('profil')) {
      this.router.navigate(['/profile']);
      setTimeout(() => this.stopListening(), 1000);
      return;
    }
    if (command.includes('ayar')) {
      this.router.navigate(['/settings']);
      setTimeout(() => this.stopListening(), 1000);
      return;
    }

    console.log('âŒ Komut anlaÅŸÄ±lamadÄ±:', command);
    // AnlaÅŸÄ±lamadÄ±ÄŸÄ±nda da modal'Ä± kapat
    setTimeout(() => this.stopListening(), 2000);
  }

  // --- CONTROLS ---
  toggleLight() { this.lightPercent = this.lightPercent > 0 ? 0 : 100; this.lightPercentProxy = this.lightPercent; }
  toggleCurtainWithBackend() { this.curtainOpen = !this.curtainOpen; this.curtainTargetPos = this.curtainOpen ? 100 : 0; }
  toggleWaterLeak() { this.waterLeak = !this.waterLeak; }
  toggleSmokeAlert() { this.smokeAlert = !this.smokeAlert; }
  toggleMotionAlert() { this.motionAlert = !this.motionAlert; }

  // Drag
  startTempDrag(e: any) { this.draggingTemp = true; }

  dragCenterX = 0;
  dragCenterY = 0;

  startLightDrag(e: MouseEvent | TouchEvent) {
    this.draggingLight = true;
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    this.dragCenterX = rect.left + rect.width / 2;
    this.dragCenterY = rect.top + rect.height / 2;
  }

  @HostListener('window:mouseup') @HostListener('window:touchend')
  stopDrag() { this.draggingTemp = false; this.draggingLight = false; }

  @HostListener('window:mousemove', ['$event']) @HostListener('window:touchmove', ['$event'])
  onMove(e: any) {
    if (this.draggingTemp) {
      this.tempPercent = Math.min(100, Math.max(0, this.tempPercent + (e.movementX || 0) * 0.5));
      this.tempTarget = Math.round(15 + (this.tempPercent / 100) * 15);
    }
    if (this.draggingLight) {
      // Calculate angle
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      const dx = clientX - this.dragCenterX;
      const dy = clientY - this.dragCenterY;

      // Atan2 gives -PI to PI
      // We want Top (-90deg) to be 0
      // atan2(y,x) -> 0 is right, 90 is down, -90 is top, 180 is left
      let angleDeg = Math.atan2(dy, dx) * (180 / Math.PI);

      // Normalize so -90 is 0, goes clockwise
      // -90 -> 0
      // 0 -> 90
      // 90 -> 180
      // 180 -> 270
      // -179 -> 271 ...

      let normalizedAngle = angleDeg + 90;
      if (normalizedAngle < 0) normalizedAngle += 360;

      // Now 0 is top, 360 is top.
      // Map 0-360 to 0-100
      let pct = (normalizedAngle / 360) * 100;

      // Clamp or loop? Slider usually 0-100 clamped or allow loop? 
      // Let's allow full rotation but maybe clamp if large jump? 
      // Simple 1-1 mapping is fine.

      this.lightPercent = Math.min(100, Math.max(0, pct));
      this.lightPercentProxy = this.lightPercent;
      this.lightTargetLux = Math.round(this.lightPercent * 10);
    }
  }

  // Helpers for template (Knob position)
  // 0% -> -90 deg (Top)
  getCos(pct: number): number {
    const angleRad = ((pct / 100) * 360 - 90) * (Math.PI / 180);
    return Math.cos(angleRad);
  }
  getSin(pct: number): number {
    const angleRad = ((pct / 100) * 360 - 90) * (Math.PI / 180);
    return Math.sin(angleRad);
  }
}
