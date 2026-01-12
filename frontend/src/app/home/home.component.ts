import {
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
  ElementRef,
  OnDestroy,
  HostListener,
  NgZone,
  inject,
  ChangeDetectionStrategy,
  signal,
  computed,
  effect,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { Subscription, combineLatest } from 'rxjs';
import { HttpClientModule, HttpClient } from '@angular/common/http';
import {
  DashboardApiService,
  DeviceDto,
  SceneDto,
  NotificationDto,
  EnergyStatsDto,
  RecommendationDto,
} from '../services/dashboard-api.service';
import { DeviceService, Device } from '../services/device.service';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { LiveReadingsComponent } from '../smart-home/live-readings.component';
import { SubAccountService } from '../services/sub-account.service';
import { SensorStateService } from '../services/sensor-state.service';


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
  imports: [CommonModule, FormsModule, HttpClientModule, RouterLink],
  providers: [DatePipe],
  template: `
    <div class="cyber-shell" [attr.data-theme]="theme$ | async" [class.child-theme]="isChildUser" [ngClass]="{'child-theme': isChildUser}">
      
      <!-- SHARED NAVBAR REMOVED -->
      <!-- MAIN LAYOUT-FULL WIDTH -->
      <div class="main-dashboard">
      
          <!-- CHILD HERO SECTION -->
          <div *ngIf="isChildUser" class="child-header">
             <div class="gamification-card">
               <svg class="star-icon" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
               <span>{{ childStats().stars }} Stars Today!</span>
             </div>
             
             <!-- TIMER WIDGET -->
             <div class="gamification-card study-timer" [class.active]="isStudyMode()">
               <div class="timer-display" *ngIf="isStudyMode()">
                  <div class="timer-kpi">{{ formatTime(timeLeft()) }}</div>
                  <div class="timer-label">Focusing on: {{ activeTask()?.text }}</div>
                  <button class="stop-btn" (click)="stopTimer()">⏸ Pause / Stop</button>
               </div>
               <div class="timer-placeholder" *ngIf="!isStudyMode()">
                  <span>👈 Select a mission from the list to start timer.</span>
               </div>
             </div>

             <!-- NEW TASKS WIDGET -->
             <div class="gamification-card tasks-card">
                <h3>📝 My Missions</h3>
                <div class="task-list">
                  <div *ngFor="let t of childStats().tasks" class="task-item" [class.approved]="t.status==='approved'">
                    <!-- Checkbox for manual quick complete or status indicator -->
                    <div class="status-indicator">
                        <span *ngIf="t.status==='todo'" (click)="startTaskTimer(t)" title="Start Timer">▶️</span>
                        <span *ngIf="t.status==='in_progress'">⏳</span>
                        <span *ngIf="t.status==='pending'" title="Waiting for Parent">🕒</span>
                        <span *ngIf="t.status==='approved'" title="Approved!">✅</span>
                    </div>
                    
                    <div class="task-info">
                        <span class="t-text" [class.done]="t.status==='approved' || t.status==='pending'">{{ t.text }}</span>
                        <span class="t-dur">{{ t.duration }}m</span>
                    </div>
                  </div>
                  
                  <div class="add-task">
                    <input #newTask type="text" placeholder="Mission Name..." style="flex:2">
                    <input #newDur type="number" placeholder="Min" style="width:60px" value="20">
                    <button (click)="addTask(newTask.value, newDur.value); newTask.value=''" class="add-btn">+</button>
                  </div>
                </div>
             </div>
          </div>
          
          <!-- TOP ROW:Quick Actions + Smart Recs + Energy Chart + Notifications -->
          <div class="top-widgets-row">
              <!-- Quick Action Card -->
              <div class="widget-card quick-action-widget">
                  <div class="qa-content">
                      <div class="qa-weather">
                         <span class="icon">{{currentWeather()?.icon || '☀️'}}</span>
                         <div class="info">
                            <span class="deg">{{formatTemp(currentWeather()?.temp || 0)}}</span>
                            <span class="cond">{{currentWeather()?.desc || 'Loading...'}}</span>
                         </div>
                      </div>
                      <!-- 7-Day Forecast Mini Row -->
                      <div class="weather-row" *ngIf="weather7Days.length> 0">
                          <div class="wr-item" *ngFor="let d of weather7Days()">
                              <span class="wr-d">{{d.day}}</span>
                              <span class="wr-i">{{d.icon}}</span>
                              <span class="wr-t">{{formatTemp(d.temp)}}</span>
                          </div>
                      </div>
                      <div class="qa-buttons">
                          <button class="act-btn security" [routerLink]="['/' + userRole + '/support']" (click)="playClickSound()">
                              <div class="icon-circle"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
                              <span>Support</span>
                          </button>
                          <button class="act-btn" [class.active]="moodLighting()" (click)="triggerScene('Mood'); playClickSound()">
                              <div class="icon-circle"><svg viewBox="0 0 24 24"><path d="M12 2v8"/><path d="m4.93 4.93 1.41 1.41"/><path d="M2 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="M12 18v4"/><path d="m17.66 17.66 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/></svg></div>
                              <span>{{moodLighting() ? 'Mood Active' : 'Set Mood Lighting'}}</span>
                          </button>
                      </div>
                  </div>
              </div>

              <!-- Sensor History & Alarms (replaces removed widgets) -->
              <div class="sensor-analytics-inline" style="background:rgba(255,255,255,0.02); border-radius:20px; padding:24px;">
                 <div class="sa-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
                     <h4 style="margin:0;">Sensor History & Alarms</h4>
                     <div class="sa-sensor-selector" style="display:flex; gap:10px; flex-wrap:wrap;">
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Temperature')" (click)="fetchSensorHistory('Temperature')">Temp</button>
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Humidity')" (click)="fetchSensorHistory('Humidity')">Humidity</button>
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Light')" (click)="fetchSensorHistory('Light')">Light</button>
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Motion')" (click)="fetchSensorHistory('Motion')">Motion</button>
                     </div>
                     <div class="sa-filters" style="display:flex; gap:6px;">
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='10m'" (click)="selectTimeRange('10m')">10m</button>
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='1h'" (click)="selectTimeRange('1h')">1h</button>
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='6h'" (click)="selectTimeRange('6h')">6h</button>
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='12h'" (click)="selectTimeRange('12h')">12h</button>
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='24h'" (click)="selectTimeRange('24h')">24h</button>
                         <button class="filter-btn" [class.active]="selectedTimeRange()==='1w'" (click)="selectTimeRange('1w')">1w</button>
                     </div>
                 </div>
                 
                 <!-- NO DATA MESSAGE -->
                 <div *ngIf="!historyData || historyData.length === 0" style="text-align:center; padding:40px 20px; color:var(--mut);">
                     <svg viewBox="0 0 24 24" style="width:40px; height:40px; stroke:currentColor; fill:none; margin:0 auto 15px; opacity:0.3;">
                         <path d="M12 2v20M2 12h20"/>
                     </svg>
                     <h4 style="margin:0 0 8px; color:var(--txt);">No Sensor Data</h4>
                     <p style="margin:0; font-size:0.85rem;">Connect MQTT sensors to see data.</p>
                 </div>
                 
                 <!-- DATA VISUALIZATION -->
                 <div class="sa-content" *ngIf="historyData() && historyData().length > 0" style="display:grid; grid-template-columns: 1fr 2fr; gap:20px; min-height: 200px;">
                     <!-- STATUS FLOW (Left) -->
                     <div style="background:rgba(255,255,255,0.03); border-radius:12px; padding:16px;">
                         <h5 style="margin:0 0 16px; color:var(--mut); font-size:0.85rem;">{{selectedHistorySensor()}} Status</h5>
                         <div style="display:flex; justify-content:space-between; align-items:center; height:100px;">
                            <div style="text-align:center; padding:12px; background:var(--bg-card); border:2px solid #22c55e; border-radius:50%; width:60px; height:60px; display:grid; place-items:center;">
                                <div style="font-size:0.65rem; color:#22c55e;">MIN</div>
                                <div style="font-weight:700; font-size:0.9rem;">{{formatSensorValue(minVal())}}</div>
                            </div>
                            <div style="text-align:center; padding:14px; background:var(--bg-card); border:2px solid #3b82f6; border-radius:50%; width:70px; height:70px; display:grid; place-items:center;">
                                <div style="font-size:0.65rem; color:#3b82f6;">AVG</div>
                                <div style="font-weight:700; font-size:1rem;">{{formatSensorValue(avgVal())}}</div>
                            </div>
                            <div style="text-align:center; padding:12px; background:var(--bg-card); border:2px solid #f97316; border-radius:50%; width:60px; height:60px; display:grid; place-items:center;">
                                <div style="font-size:0.65rem; color:#f97316;">MAX</div>
                                <div style="font-weight:700; font-size:0.9rem;">{{formatSensorValue(maxVal())}}</div>
                            </div>
                         </div>
                     </div>
                     <!-- CHART (Right) -->
                     <div style="background:rgba(255,255,255,0.03); border-radius:12px; padding:16px; display:flex; flex-direction:column;">
                         <div style="flex:1; position:relative; display:flex;">
                             <!-- Y-axis labels -->
                             <div style="display:flex; flex-direction:column-reverse; justify-content:space-between; padding-right:8px; font-size:0.7rem; color:var(--mut); min-width:35px;">
                                <span *ngFor="let label of yAxisLabels">{{label}}</span>
                             </div>
                             <!-- Chart -->
                             <svg [attr.data-key]="chartUpdateKey()" viewBox="0 0 800 180" preserveAspectRatio="none" style="width:100%; height:100%;">
                                <defs>
                                   <linearGradient id="chartFill2" x1="0" x2="0" y1="0" y2="1">
                                      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.4"/>
                                      <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
                                   </linearGradient>
                                </defs>
                                <line x1="0" y1="45" x2="800" y2="45" stroke="rgba(255,255,255,0.05)" />
                                <line x1="0" y1="90" x2="800" y2="90" stroke="rgba(255,255,255,0.05)" />
                                <line x1="0" y1="135" x2="800" y2="135" stroke="rgba(255,255,255,0.05)" />
                                <path [attr.d]="historyGradientPath" fill="url(#chartFill2)" />
                                <path [attr.d]="historyPath" fill="none" stroke="#60a5fa" stroke-width="3" vector-effect="non-scaling-stroke" style="filter:drop-shadow(0 0 4px #60a5fa);" />
                             </svg>
                         </div>
                         <div style="display:flex; justify-content:space-between; margin-top:8px; font-size:0.7rem; color:var(--mut);">
                            <span *ngFor="let i of [0,1,2,3,4]">{{getHistoryLabel(i)}}</span>
                         </div>
                     </div>
                 </div>
              </div>
          </div>

          <!-- Floating Alarm Toast Container -->
      <div class="alarm-toast-container">
        <!-- Smoke Alert Toast -->
        <div class="alarm-toast fire" *ngIf="anyRoomHasSmoke">
          <div class="toast-icon">
             <svg viewBox="0 0 24 24"><path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-2.5-4.5-2.5-4.5S6 10.62 6 12a2.5 2.5 0 002.5 2.5zM15.5 14.5A2.5 2.5 0 0018 12c0-1.38-2.5-4.5-2.5-4.5S13 10.62 13 12a2.5 2.5 0 002.5 2.5zM12 22c4.97 0 9-4.03 9-9 0-4.97-9-13-9-13S3 8.03 3 13c0 4.97 4.03 9 9 9z"/></svg>
          </div>
          <div class="toast-content">
             <div class="toast-title">FIRE ALARM</div>
             <div class="toast-desc">Smoke detected! Check rooms immediately.</div>
          </div>
          <div class="toast-actions">
             <button class="toast-btn" (click)="dismissAllSmoke()">DISMISS</button>
          </div>
        </div>

        <!-- Water Leak Toast -->
        <div class="alarm-toast water" *ngIf="anyRoomHasLeak">
          <div class="toast-icon">
             <svg viewBox="0 0 24 24"><path d="M12 2.69l5.74 5.88a6 6 0 0 1-5.74 9.17A6 6 0 0 1 6.26 8.57L12 2.69z"/></svg>
          </div>
          <div class="toast-content">
             <div class="toast-title">WATER LEAK</div>
             <div class="toast-desc">Leak detected! Action required.</div>
          </div>
          <div class="toast-actions">
             <button class="toast-btn"(click)="dismissAllLeak()">ACKNOWLEDGE</button>
          </div>
        </div>

        <!-- Motion Alert Toast -->
        <div class="alarm-toast security" *ngIf="anyRoomHasMotion">
           <div class="toast-icon">
              <svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
           </div>
           <div class="toast-content">
              <div class="toast-title">INTRUSION</div>
              <div class="toast-desc">Motion detected in secure areas.</div>
           </div>
           <div class="toast-actions">
              <button class="toast-btn" (click)="dismissAllMotion()">SECURE</button>
           </div>
        </div>
      </div>

          <!-- ROOM CONTROLS SECTION -->
          <div class="rooms-section">
              <div class="section-header">
                  <h3>My Rooms</h3>
                  <button class="nav-icon-btn small"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button>
              </div>
              <div class="rooms-grid-4col">
                  <div class="room-card-new" *ngFor="let r of rooms()" (click)="selectRoom(r)" 
                       [class.has-alert]="r.smoke || r.leak"
                       [class.disabled-room]="isChildUser && !canControlRoom(r.id)">
                      <div class="rcn-bg" [style.backgroundImage]="'url(' + r.imageUrl + ')'"></div>
                      <div class="rcn-overlay">
                          <div class="rcn-top">
                              <!-- Sensor Status Icons -->
                              <div class="rcn-sensors">
                                  <span class="sensor-dot" [class.active]="r.motion" title="Motion">
                                      <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>
                                  </span>
                                  <span class="sensor-dot smoke" [class.alert]="r.smoke" title="Smoke">
                                      <svg viewBox="0 0 24 24"><path d="M12 3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2s2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
                                  </span>
                                  <span class="sensor-dot water" [class.alert]="r.leak" title="Water Leak">
                                      <svg viewBox="0 0 24 24"><path d="M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z"/></svg>
                                  </span>
                              </div>
                              <span class="rcn-icon" [class.lights-on]="hasAnyLightsOn(r.name)" [style.background]="hasAnyLightsOn(r.name) ? 'linear-gradient(135deg, #fbbf24, #f59e0b)' : '#1e293b'">
                                  💡
                              </span>
                          </div>
                          <div class="rcn-bot">
                              <h4>{{r.name}}</h4>
                              <div class="rcn-info">
                                  <span class="rcn-temp">🌡️ {{getRoomTemperature(r.name)}}</span>
                                  <span class="rcn-humidity">💧 {{getRoomHumidity(r.name)}}</span>
                                  <span class="rcn-status" [class.locked]="hasAnyDoorsLocked(r.name)">
                                      {{hasAnyDoorsLocked(r.name) ? '🔒' : '🔓'}}
                                  </span>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </div>
    </div>
    <!-- VOICE LISTENING MODAL -->
    <div class="voice-modal" *ngIf="showVoiceModal()">
      <div class="vm-content">
        <div class="vm-icon">
          <svg viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
          <div class="vm-pulse"></div>
        </div>
        <h2>Listening...</h2>
        <p>Try saying "Salon", "Mutfak", "Otopark"</p>
      </div>
    </div>

    <!--DETAIL VIEW OVERLAY(Preserved)-->
    <div class="view-detail-overlay" *ngIf="selectedRoom()">
    <!-- ATMOSPHERIC ROOM BACKGROUND -->
    <div class="room-atmosphere-bg" 
         [style.backgroundImage]="'url(' + selectedRoom()?.imageUrl + ')'"></div>
    
    <div class="detail-container glass-panel">
    <header class="detail-head">
    <button class="back-btn" (click)="clearSelection()">
    <svg viewBox="0 0 24 24"> <path d="M19 12H5" /> <path d="M12 19l-7-7 7-7" /> </svg>
                  Back to Dashboard
    </button>
    <h2> {{ selectedRoom()?.name }} Controls</h2>
  </header>

  <div class="detail-content">
  <!-- Organized Device Grid -->
  <div class="device-grid" [class.disabled-control]="selectedRoom() && !canControlRoom(selectedRoom()!.id)">

    <!-- Lights Row -->
    <div class="device-row" *ngIf="getLights().length > 0">
      <ng-container *ngFor="let device of getLights()">
        <div class="device-card compact">
          <div class="device-header">
            <i class="fas fa-lightbulb" [style.color]="device.isActive ? '#fbbf24' : '#64748b'"></i>
            <span>{{device.name}}</span>
          </div>
          <div class="device-body">
            <div class="device-icon-main" [style.color]="device.isActive ? '#fbbf24' : '#cbd5e1'">
              <i class="fas fa-lightbulb"></i>
            </div>
            <button class="device-btn" (click)="toggleDevice(device)" [class.active]="device.isActive">
              {{ device.isActive ? 'TURN OFF' : 'TURN ON' }}
            </button>
          </div>
        </div>
      </ng-container>
    </div>

    <!-- Window/Curtain Groups -->
    <ng-container *ngFor="let group of getWindowCurtainGroups()">
      <div class="device-row">
        <!-- Window Left -->
        <div class="device-card compact" *ngIf="group.windowLeft">
          <div class="device-header">
            <i class="fas fa-window-maximize" [style.color]="group.windowLeft.isActive ? '#38bdf8' : '#64748b'"></i>
            <span>{{group.windowLeft.name}}</span>
          </div>
          <div class="device-body">
            <div class="device-icon-main" [style.color]="group.windowLeft.isActive ? '#10b981' : '#cbd5e1'">
              <i class="fas fa-window-maximize"></i>
            </div>
            <div class="device-status" [style.color]="group.windowLeft.isActive ? '#10b981' : '#94a3b8'">{{group.windowLeft.isActive ? 'OPEN' : 'CLOSED'}}</div>
            <button class="device-btn" (click)="toggleDevice(group.windowLeft)" [class.active]="group.windowLeft.isActive">
              {{ group.windowLeft.isActive ? 'CLOSE WINDOW' : 'OPEN WINDOW' }}
            </button>
          </div>
        </div>

        <!-- Window Right -->
        <div class="device-card compact" *ngIf="group.windowRight">
          <div class="device-header">
            <i class="fas fa-window-maximize" [style.color]="group.windowRight.isActive ? '#38bdf8' : '#64748b'"></i>
            <span>{{group.windowRight.name}}</span>
          </div>
          <div class="device-body">
            <div class="device-icon-main" [style.color]="group.windowRight.isActive ? '#10b981' : '#cbd5e1'">
              <i class="fas fa-window-maximize"></i>
            </div>
            <div class="device-status" [style.color]="group.windowRight.isActive ? '#10b981' : '#94a3b8'">{{group.windowRight.isActive ? 'OPEN' : 'CLOSED'}}</div>
            <button class="device-btn" (click)="toggleDevice(group.windowRight)" [class.active]="group.windowRight.isActive">
              {{ group.windowRight.isActive ? 'CLOSE WINDOW' : 'OPEN WINDOW' }}
            </button>
          </div>
        </div>

        <!-- Curtain -->
        <div class="device-card compact" *ngIf="group.curtain">
          <div class="device-header">
            <i class="fas fa-bars" [style.color]="group.curtain.isActive ? '#818cf8' : '#64748b'"></i>
            <span>{{group.curtain.name}}</span>
          </div>
          <div class="device-body">
            <div class="device-icon-main" [style.color]="group.curtain.isActive ? '#818cf8' : '#64748b'">
              <i class="fas fa-bars"></i>
            </div>
            <div class="device-status" [style.color]="group.curtain.isActive ? '#818cf8' : '#64748b'">{{group.curtain.isActive ? 'OPEN' : 'CLOSED'}}</div>
            <button class="device-btn" (click)="toggleDevice(group.curtain)" [class.active]="group.curtain.isActive">
              {{ group.curtain.isActive ? 'CLOSE CURTAIN' : 'OPEN CURTAIN' }}
            </button>
          </div>
        </div>
      </div>
    </ng-container>

    <!-- Door Row -->
    <div class="device-row" *ngIf="getDoors().length > 0">
      <ng-container *ngFor="let device of getDoors()">
        <div class="device-card compact">
          <div class="device-header">
            <i class="fas" [class.fa-door-open]="device.isActive" [class.fa-door-closed]="!device.isActive" [style.color]="device.isActive ? '#10b981' : '#ef4444'"></i>
            <span>{{device.name}}</span>
          </div>
          <div class="device-body">
            <div class="device-icon-main" [style.color]="device.isActive ? '#10b981' : '#ef4444'">
              <i class="fas" [class.fa-door-open]="device.isActive" [class.fa-door-closed]="!device.isActive"></i>
            </div>
            <div class="device-status" [style.color]="device.isActive ? '#10b981' : '#ef4444'">{{device.isActive ? 'OPEN' : 'LOCKED'}}</div>
            <button class="device-btn" (click)="toggleDevice(device)" [class.active]="device.isActive">
              {{ device.isActive ? 'LOCK DOOR' : 'OPEN DOOR' }}
            </button>
          </div>
        </div>
      </ng-container>
    </div>

    <!-- Sensors Section (if any) -->
    <ng-container *ngFor="let device of roomDevices()">
      <ng-container *ngIf="isSensor(device)">
        <!-- Temperature / Heat -->
        <div class="sensor-card glass-panel interactive" *ngIf="device.sensorType === 'Heat' || device.name.toLowerCase().includes('temp')">
          <div class="sc-head">
            <div class="sc-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /> </svg>
            </div>
            <span> {{device.name}} </span>
          </div>
          <div class="sc-body">
            <div class="viz-icon-wrapper" style="height: 80px; display:flex; align-items:center; justify-content:center; font-size: 3rem; color: #f43f5e; margin-bottom: 10px;">
               <i class="fas fa-thermometer-half"></i>
            </div>
            <div class="temp-control-advanced">
              <div class="temp-labels">
                <div class="temp-label-item">
                  <div class="temp-label-title"> Min </div>
                  <div class="temp-label-value" style="color: #3b82f6;"> {{ formatTemp(getTempStats(device.name).min) }} </div>
                </div>
                <div class="temp-label-item current">
                  <div class="temp-label-title"> Current </div>
                  <div class="temp-label-value-large"> {{ formatTemp(getTempStats(device.name).current) }}</div>
                </div>
                <div class="temp-label-item">
                  <div class="temp-label-title"> Max </div>
                  <div class="temp-label-value" style="color: #ef4444;"> {{ formatTemp(getTempStats(device.name).max) }} </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Motion -->
        <div class="sensor-card glass-panel" *ngIf="device.sensorType === 'Motion' || device.name.toLowerCase().includes('motion')">
          <div class="sc-head">
            <div class="sc-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /> </svg>
            </div>
            <span> {{device.name}} </span>
            <span class="status-tag"> {{ device.isActive ? 'Detected' : 'None' }}</span>
          </div>
          <div class="viz-stage" style="padding: 0; height: 100px; display:flex; align-items:center; justify-content:center; font-size: 3.5rem; color: #38bdf8;" [style.opacity]="device.isActive ? 1 : 0.3" [class.glow-blue]="device.isActive">
            <i class="fas fa-running"></i>
          </div>
        </div>

        <!-- Smoke -->
        <div class="sensor-card glass-panel" [class.danger]="device.isActive" *ngIf="device.sensorType === 'Smoke' || device.name.toLowerCase().includes('smoke')">
          <div class="sc-head">
            <div class="sc-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" /> </svg>
            </div>
            <span> {{device.name}} </span>
            <span class="status-tag" [class.leak]="device.isActive"> {{ device.isActive ? 'ALARM!' : 'Normal' }}</span>
          </div>
          <div class="viz-stage" style="padding: 0; height: 100px; display:flex; align-items:center; justify-content:center; font-size: 3.5rem; color: #94a3b8;" [style.color]="device.isActive ? '#f43f5e' : '#94a3b8'" [class.pulse-red]="device.isActive">
            <i class="fas fa-smog"></i>
          </div>
        </div>

        <!-- Humidity -->
        <div class="sensor-card glass-panel" *ngIf="device.sensorType === 'Humidity' || device.name.toLowerCase().includes('humid')">
          <div class="sc-head">
            <div class="sc-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <path d="M12 2.69l5.74 5.88a6 6 0 0 1-5.74 9.17A6 6 0 0 1 6.26 8.57L12 2.69z" /> </svg>
            </div>
            <span> {{device.name}} </span>
          </div>
          <div class="sc-body" style="padding: 20px; text-align:center;">
             <div style="font-size: 2.5rem; font-weight: 700; color: #38bdf8;">45%</div>
             <div style="color: #94a3b8; font-size: 0.9rem; margin-top:5px;">Relative Humidity</div>
          </div>
        </div>

        <!-- Light Sensor -->
        <div class="sensor-card glass-panel" *ngIf="device.sensorType === 'Light' || device.name.toLowerCase().includes('lux')">
          <div class="sc-head">
            <div class="sc-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <circle cx="12" cy="12" r="5" /> <line x1="12" y1="1" x2="12" y2="3" /> <line x1="12" y1="21" x2="12" y2="23" /> </svg>
            </div>
            <span> {{device.name}} </span>
          </div>
          <div class="sc-body" style="padding: 20px; text-align:center;">
             <div style="font-size: 2.5rem; font-weight: 700; color: #fbbf24;">450 Lx</div>
             <div style="color: #94a3b8; font-size: 0.9rem; margin-top:5px;">Ambient Light Level</div>
          </div>
        </div>
      </ng-container>
    </ng-container>

  </div>
  </div>
    </div>
    </div>

    </div>
      `,
  styles: [`
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host {
  display:block; font-family: 'Outfit', sans-serif; height: 100vh; overflow: hidden;
}
    :host::-webkit-scrollbar { display: none; }
    :host { -ms-overflow-style: none; scrollbar-width: none; }
    .cyber-shell { 
      padding: 16px 24px; 
      /* padding-top: 100px;  REMOVED - Handled by Layout */
      max-width: 1920px; 
      margin: 0 auto;
      overflow: hidden;
    }

    /* ========== ROOM ATMOSPHERE BACKGROUND ========== */
    .room-atmosphere-bg {
      position: absolute !important; 
      top: 0; left: 0; right: 0; bottom: 0;
      z-index: 0 !important; 
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      filter: blur(4px); /* Very light blur */
      transform: scale(1.05); /* Slight zoom reduce */
      opacity: 1 !important;
    }
    .room-atmosphere-bg::after {
      content: '';
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.15); /* Very transparent overlay */
      backdrop-filter: none;
      z-index: 1;
    }
    
    .view-detail-overlay {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    
    .detail-container {
      position: relative;
      z-index: 10;
      width: 100%;
      max-width: 1400px;
      max-height: 90vh;
      overflow-y: auto;
      background: transparent !important;
      border: none;
      box-shadow: none;
      scrollbar-width: none; /* Firefox */
      -ms-overflow-style: none; /* IE/Edge */
    }
    .detail-container::-webkit-scrollbar { display: none; }
    
    .detail-head {
      padding: 16px 24px; /* Reduced padding */
      border-bottom: 1px solid rgba(59, 130, 246, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(0, 0, 0, 0.2);
      backdrop-filter: blur(10px);
    }
    
    .back-btn {
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(59, 130, 246, 0.1);
      border: 1px solid rgba(59, 130, 246, 0.3);
      color: var(--pri);
      padding: 8px 16px; /* Reduced padding */
      border-radius: 8px;
      cursor: pointer;
      font-weight: 500;
      transition: all 0.2s;
    }
    .back-btn:hover {
      background: rgba(59, 130, 246, 0.2);
      border-color: var(--pri);
      transform: translateX(-5px);
    }
    .back-btn svg {
      width: 18px; /* Slightly smaller */
      height: 18px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
    }
    
    .glow-blue {
      animation: glow-blue-pulse 2s infinite;
    }
    @keyframes glow-blue-pulse {
      0%, 100% { filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.3)); }
      50% { filter: drop-shadow(0 0 20px rgba(56, 189, 248, 0.6)); }
    }
    
    .pulse-red {
      animation: pulse-red-anim 1s infinite;
    }
    @keyframes pulse-red-anim {
      0%, 100% { transform: scale(1); filter: drop-shadow(0 0 5px rgba(244, 63, 94, 0.3)); }
      50% { transform: scale(1.1); filter: drop-shadow(0 0 20px rgba(244, 63, 94, 0.8)); }
    }
    
    .detail-content {
      padding: 20px; /* Reduced padding */
    }

    /* ========== COMPACT DEVICE CARDS ========== */
    .device-grid {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 15px;
    }

    .device-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 12px;
    }

    .device-card.compact {
      position: relative;
      background: rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 16px;
      padding: 16px;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 
        0 4px 16px rgba(0, 0, 0, 0.3),
        inset 0 1px 0 rgba(255, 255, 255, 0.1);
    }

    .device-card.compact:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.25);
      transform: translateY(-2px);
      box-shadow: 
        0 8px 24px rgba(0, 0, 0, 0.4),
        inset 0 1px 0 rgba(255, 255, 255, 0.15),
        0 0 20px rgba(59, 130, 246, 0.15);
    }

    .device-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .device-header i {
      font-size: 1.5rem;
      transition: all 0.3s;
    }

    .device-header span {
      font-size: 0.95rem;
      font-weight: 600;
      color: #fff;
      flex: 1;
    }

    .device-body {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 8px 0;
    }

    .device-value {
      font-size: 2rem;
      font-weight: 700;
      color: #fbbf24;
      text-shadow: 0 0 10px rgba(251, 191, 36, 0.3);
    }

    .device-status {
      font-size: 0.85rem;
      font-weight: 600;
      color: #94a3b8;
      background: rgba(255, 255, 255, 0.05);
      padding: 4px 12px;
      border-radius: 12px;
      transition: all 0.3s;
    }

    .device-icon-main {
      font-size: 5rem;
      margin: 20px 0;
      transition: all 0.3s;
      filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.5));
      opacity: 1;
      display: block;
    }

    .device-icon-large {
      font-size: 2.5rem;
      margin: 8px 0;
    }

    .device-btn {
      width: 100%;
      padding: 10px 16px;
      background: rgba(59, 130, 246, 0.15);
      border: 1px solid rgba(59, 130, 246, 0.3);
      border-radius: 8px;
      color: #60a5fa;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .device-btn:hover {
      background: rgba(59, 130, 246, 0.25);
      border-color: rgba(59, 130, 246, 0.5);
      transform: translateY(-1px);
    }

    .device-btn.active {
      background: rgba(59, 130, 246, 0.3);
      border-color: #60a5fa;
      box-shadow: 0 0 15px rgba(59, 130, 246, 0.3);
    }

    /* ========== SENSOR CARDS GLASSMORPHISM ========== */
    .detail-content .sensor-stack {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 15px; /* Reduced gap */
      margin-top: 15px;
    }
    
    /* Responsive: 2 columns on tablets */
    @media (max-width: 1200px) {
      .detail-content .sensor-stack {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    
    /* Responsive: 1 column on mobile */
    @media (max-width: 768px) {
      .detail-content .sensor-stack {
        grid-template-columns: 1fr;
      }
    }
    
    .detail-content .sensor-card,
    .detail-content .sensor-card.glass-panel {
      position: relative;
      padding: 16px; /* Reduced padding */
      border-radius: 16px; /* Slightly smaller radius */
      /* Glassmorphism Effect - FORCED */
      background: rgba(255, 255, 255, 0.05) !important;
      backdrop-filter: blur(20px) saturate(180%) !important;
      -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
      /* Borders & Shadow */
      border: 1px solid rgba(255, 255, 255, 0.18) !important;
      box-shadow: 
        0 8px 32px rgba(0, 0, 0, 0.37),
        inset 0 1px 0 rgba(255, 255, 255, 0.1),
        0 0 0 1px rgba(255, 255, 255, 0.05) !important;
      /* Transitions */
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
    }
    
    /* Highlight Effect - Top Light Reflection */
    .sensor-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 50%;
      background: linear-gradient(
        to bottom,
        rgba(255, 255, 255, 0.15) 0%,
        rgba(255, 255, 255, 0.05) 50%,
        transparent 100%
      );
      pointer-events: none;
      opacity: 0.6;
    }
    
    /* Shimmer Effect - Subtle Shine */
    .sensor-card::after {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: linear-gradient(
        45deg,
        transparent 30%,
        rgba(255, 255, 255, 0.1) 50%,
        transparent 70%
      );
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.6s;
    }
    
    .sensor-card:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.25);
      box-shadow: 
        0 8px 32px rgba(31, 38, 135, 0.37),
        inset 0 1px 0 rgba(255, 255, 255, 0.15),
        0 0 0 1px rgba(255, 255, 255, 0.1),
        0 0 20px rgba(59, 130, 246, 0.2);
      transform: translateY(-4px);
    }
    
    .sensor-card:hover::after {
      opacity: 1;
      animation: shimmer 2s ease-in-out;
    }
    
    @keyframes shimmer {
      0% { transform: translateX(-100%) translateY(-100%) rotate(45deg); }
      100% { transform: translateX(100%) translateY(100%) rotate(45deg); }
    }
    
    .glass-panel {
      /* Additional glassmorphism for nested panels */
      background: rgba(255, 255, 255, 0.03);
      backdrop-filter: blur(15px);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .interactive {
      cursor: pointer;
    }
    
    .sc-head {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      font-size: 1rem;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.95);
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    }
    
    .sc-icon {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      background: rgba(59, 130, 246, 0.15);
      border-radius: 12px;
      border: 1px solid rgba(59, 130, 246, 0.3);
    }
    
    .sc-icon svg {
      color: #3b82f6;
      filter: drop-shadow(0 0 8px rgba(59, 130, 246, 0.5));
    }
    
    .sc-body {
      position: relative;
      z-index: 1;
    }

    /* ========== ROOM CARDS SECTION ========== */
    .rooms-section {
      margin-bottom: 30px;
    }
    
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }
    
    .section-header h3 {
      font-size: 1.5rem;
      font-weight: 600;
      color: var(--txt);
    }
    
    .rooms-grid-4col {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 20px;
    }
    
    .room-card-new {
      position: relative;
      height: 280px;
      border-radius: 16px;
      overflow: hidden;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      border: 1px solid rgba(59, 130, 246, 0.2);
    }
    
    .room-card-new:hover {
      transform: translateY(-8px);
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(59, 130, 246, 0.4);
    }
    
    .room-card-new.has-alert {
      border-color: #ef4444;
      box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
      animation: pulse-red 2s infinite;
    }
    
    /* ROOM BACKGROUND IMAGE - FORCED */
    .room-card-new .rcn-bg {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      width: 100% !important;
      height: 100% !important;
      background-size: cover !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      filter: brightness(0.7) !important;
      transition: all 0.3s !important;
      z-index: 0 !important;
    }
    
    .room-card-new:hover .rcn-bg {
      filter: brightness(0.9) !important;
      transform: scale(1.05) !important;
    }
    
    .room-card-new .rcn-overlay {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      background: linear-gradient(
        to top,
        rgba(10, 14, 23, 0.95) 0%,
        rgba(10, 14, 23, 0.7) 40%,
        rgba(10, 14, 23, 0.3) 70%,
        transparent 100%
      ) !important;
      padding: 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      z-index: 1 !important;
    }
    
    .rcn-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    
    .rcn-name {
      font-size: 1.5rem;
      font-weight: 600;
      color: #fff;
      margin-bottom: 4px;
    }
    
    .rcn-subtitle {
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.7);
    }
    
    .rcn-stats {
      display: flex;
      gap: 12px;
      margin-top: 12px;
    }
    
    .rcn-stat {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.9);
    }
    
    .rcn-stat svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
    }

    /* VOICE MODAL */
    .voice-modal { position:fixed; inset: 0; z-index: 200; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(15px); display:flex; align-items:center; justify-content:center; animation:fadeIn .3s; }
    .vm-content { text-align:center; color: #fff; }
    .vm-icon { width: 80px; height: 80px; background:linear-gradient(135deg, #3b82f6, #f97316); border-radius: 50%; display:grid; place-items:center; margin: 0 auto 30px; position:relative; }
    .vm-icon svg { width: 40px; height: 40px; fill:none; stroke: #fff; stroke-width: 2; }
    .vm-pulse { position:absolute; inset: -20px; border: 2px solid #f97316; border-radius: 50%; animation:pulse-vm 1.5s infinite; opacity: 0; }
@keyframes pulse-vm { 0% { transform:scale(0.8); opacity: 1; } 100% { transform:scale(1.5); opacity: 0; } }
    .vm-content h2 { font-size: 2rem; margin-bottom: 10px; font-weight: 300; }
    .vm-content p { color: #94a3b8; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

    /* ========== FLOATING ALARM TOASTS ========== */
    .alarm-toast-container {
       position: fixed;
       top: 100px;
       left: 20px;
       z-index: 11000;
       display: flex;
       flex-direction: column;
       gap: 15px;
       width: 90%;
       max-width: 400px;
       pointer-events: none;
    }
    .alarm-toast {
       pointer-events: auto;
       background: rgba(15, 23, 42, 0.95);
       backdrop-filter: blur(16px);
       border: 1px solid rgba(255,255,255,0.1);
       border-left: 4px solid #fff;
       border-radius: 16px;
       padding: 16px 20px;
       display: flex;
       align-items: center;
       gap: 20px;
       box-shadow: 0 10px 40px rgba(0,0,0,0.5);
       animation: toastSlideDown 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
       overflow: hidden;
       position: relative;
    }
    .alarm-toast::after {
       content: '';
       position: absolute;
       inset: 0;
       background: linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent);
       animation: shimmer 2s infinite;
    }

    @keyframes toastSlideDown {
       from { transform: translateY(-50px) scale(0.9); opacity: 0; }
       to { transform: translateY(0) scale(1); opacity: 1; }
    }

    .alarm-toast.fire { border-left-color: #ef4444; box-shadow: 0 10px 40px rgba(239, 68, 68, 0.3); }
    .alarm-toast.fire .toast-icon { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
    .alarm-toast.fire .toast-title { color: #ef4444; }
    
    .alarm-toast.water { border-left-color: #06b6d4; box-shadow: 0 10px 40px rgba(6, 182, 212, 0.3); }
    .alarm-toast.water .toast-icon { background: rgba(6, 182, 212, 0.2); color: #06b6d4; }
    .alarm-toast.water .toast-title { color: #06b6d4; }

    .alarm-toast.security { border-left-color: #eab308; box-shadow: 0 10px 40px rgba(234, 179, 8, 0.3); }
    .alarm-toast.security .toast-icon { background: rgba(234, 179, 8, 0.2); color: #eab308; }
    .alarm-toast.security .toast-title { color: #eab308; }

    .toast-icon {
       width: 44px; height: 44px; border-radius: 12px;
       display: grid; place-items: center;
       flex-shrink: 0;
    }
    .toast-icon svg { width: 24px; height: 24px; fill: currentColor; }

    .toast-content { flex: 1; }
    .toast-title { font-size: 0.8rem; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px; }
    .toast-desc { font-size: 0.9rem; color: #cbd5e1; }

    .toast-actions { }
    .toast-btn {
       background: rgba(255,255,255,0.1);
       border: 1px solid rgba(255,255,255,0.1);
       color: #fff;
       padding: 8px 16px;
       border-radius: 8px;
       font-size: 0.75rem;
       font-weight: 600;
       cursor: pointer;
       transition: all 0.2s;
    }
    .toast-btn:hover { background: #fff; color: #0f172a; }

    /* ========== NEW FULL-WIDTH DASHBOARD LAYOUT ========== */
    .main-dashboard {
      display:flex;
      flex-direction:column;
      gap: 16px;
      max-height: calc(100vh - 80px);
      overflow: hidden;
      max-height: 90vh;
      overflow-y: auto;
      padding-bottom: 100px;
    }
    
    /* Custom Scrollbar */
    .main-dashboard::-webkit-scrollbar {
      width: 8px;
    }
    
    .main-dashboard::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 10px;
    }
    
    .main-dashboard::-webkit-scrollbar-thumb {
      background: var(--pri);
      border-radius: 10px;
      transition: background 0.3s ease;
    }
    
    .main-dashboard::-webkit-scrollbar-thumb:hover {
      background: rgba(59, 130, 246, 0.8);
    }

    /* TOP WIDGETS ROW */
    .top-widgets-row {
  display:grid;
  grid-template-columns: 1fr 2fr;
  gap: 16px;
  align-items:stretch;
}
@media(max-width: 900px) { .top-widgets-row { grid-template-columns: 1fr; } }

    /* WIDGET CARDS-Premium Glass Design */
    .widget-card {
  background:linear-gradient(145deg, rgba(16, 24, 40, 0.95), rgba(10, 14, 23, 0.9));
  border: 1px solid rgba(59, 130, 246, 0.1);
  border-radius: 20px;
  padding: 24px;
  backdrop-filter:blur(20px);
  box-shadow:
  0 8px 32px rgba(0, 0, 0, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.03),
      inset 0 1px 0 rgba(255, 255, 255, 0.05);
  transition:all 0.3s ease;
  position:relative;
  overflow:hidden;
}
    .widget-card::before {
  content: '';
  position:absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background:linear-gradient(90deg, transparent, rgba(249, 115, 22, 0.5), transparent);
}
    
    /* Light Theme Widget Cards - Modern Glassmorphism */
    .cyber-shell[data-theme='light'] .widget-card {
      background: linear-gradient(145deg, 
        rgba(255, 255, 255, 0.95), 
        rgba(248, 250, 252, 0.98)
      );
      border: 1px solid rgba(203, 213, 225, 0.4);
      box-shadow:
        0 8px 32px rgba(15, 23, 42, 0.08),
        0 2px 8px rgba(15, 23, 42, 0.04),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);
      backdrop-filter: blur(20px);
    }
    
    .cyber-shell[data-theme='light'] .widget-card::before {
      background: linear-gradient(90deg, 
        transparent, 
        rgba(59, 130, 246, 0.3), 
        transparent
      );
    }
    
    .cyber-shell[data-theme='light'] .widget-card:hover {
      transform: translateY(-2px);
      box-shadow:
        0 12px 40px rgba(15, 23, 42, 0.12),
        0 4px 12px rgba(59, 130, 246, 0.1),
        inset 0 1px 0 rgba(255, 255, 255, 1);
      border-color: rgba(59, 130, 246, 0.3);
    }
    .widget-card:hover {
  border-color:rgba(59, 130, 246, 0.25);
  transform:translateY(-2px);
  box-shadow:
  0 12px 40px rgba(0, 0, 0, 0.4),
    0 0 30px rgba(59, 130, 246, 0.1);
}

    .widget-header {
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
    .widget-header h3, .widget-header h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color:var(--mut);
  text-transform:uppercase;
  letter-spacing: 1px;
}

    /* Quick Action Widget */
    .quick-action-widget { grid-column:span 1; }
    .qa-content { display:flex; flex-direction:column; gap: 16px; }
    .qa-weather {
  background:linear-gradient(135deg, rgba(249, 115, 22, 0.15), rgba(59, 130, 246, 0.1));
  padding: 16px;
  border-radius: 16px;
  display:flex;
  align-items:center;
  gap: 12px;
  border: 1px solid rgba(249, 115, 22, 0.2);
}
    .qa-weather.icon { font-size: 2.5rem; filter:drop-shadow(0 4px 8px rgba(249, 115, 22, 0.3)); }
    .qa-weather.info { display:flex; flex-direction:column; }
    .qa-weather.deg { font-size: 1.4rem; font-weight: 700; color: #f97316; text-shadow: 0 0 15px rgba(249, 115, 22, 0.4); }
    .qa-weather.cond { font-size: 0.85rem; color:var(--mut); }
    
    .weather-row { display:flex; gap: 8px; flex-wrap:wrap; }
    .wr-item {
  background:rgba(255, 255, 255, 0.03);
  padding: 8px 12px;
  border-radius: 10px;
  text-align:center;
  border: 1px solid rgba(255, 255, 255, 0.05);
  flex: 1;
  min-width: 50px;
}
    .wr-d { font-size: 0.7rem; color:var(--mut); display:block; }
    .wr-i { font-size: 1rem; display:block; margin: 4px 0; }
    .wr-t { font-size: 0.75rem; color: #f97316; font-weight: 600; }

    .qa-buttons { display:flex; gap: 12px; }
    .act-btn {
  flex: 1;
  background:linear-gradient(145deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.02));
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  color:var(--txt);
  cursor:pointer;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap: 8px;
  padding: 16px 12px;
  transition:all .3s ease;
}
    .act-btn:hover {
  background:linear-gradient(145deg, rgba(59, 130, 246, 0.15), rgba(249, 115, 22, 0.1));
  border-color:rgba(59, 130, 246, 0.3);
  transform:translateY(-2px);
}
    .act-btn.active {
  border-color: #f97316;
  background:linear-gradient(145deg, rgba(249, 115, 22, 0.2), rgba(249, 115, 22, 0.1));
  box-shadow: 0 0 20px rgba(249, 115, 22, 0.2);
}
    .act-btn.security.active.icon-circle { color: #22c55e; }
    .icon-circle { font-size: 1.5rem; color:var(--mut); }
    .icon-circle svg { width: 28px; height: 28px; stroke:currentColor; fill:none; stroke-width: 1.5; }
    .act-btn span { font-size: 0.75rem; text-align:center; line-height: 1.3; color:var(--mut); }

    /* Sensor Analytics Filters */
    .filter-btn {
      background:rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color:var(--mut);
      padding: 6px 16px;
      border-radius: 99px;
      cursor:pointer;
      font-size: 0.85rem;
      transition:all 0.2s;
    }
    .filter-btn:hover {
      background:rgba(255, 255, 255, 0.1);
      color: #fff;
    }
    .filter-btn.active {
      background:rgba(59, 130, 246, 0.15);
      color: #60a5fa;
      border-color: #60a5fa;
      box-shadow: 0 0 10px rgba(59, 130, 246, 0.2);
    }

    /* Recommendations Widget */
    .recs-widget.rec-item {
  display:flex;
  align-items:center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
    .recs-widget.rec-item:last-child { border-bottom:none; }
    .rec-icon {
  width: 40px;
  height: 40px;
  background:linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(249, 115, 22, 0.15));
  border-radius: 12px;
  display:grid;
  place-items:center;
  font-size: 1.2rem;
}
    .rec-text { flex: 1; display:flex; flex-direction:column; }
    .rt-t { font-size: 0.85rem; font-weight: 500; color:var(--txt); }
    .rt-d { font-size: 0.75rem; color:var(--mut); }

    /* Energy Widget */
    .energy-widget.chart-donut-wrap { height: 160px; position:relative; }
    .donut-center { position:absolute; inset: 0; display:grid; place-items:center; pointer-events:none; }
    .dc-val {
  font-size: 2rem;
  font-weight: 700;
  background:linear-gradient(135deg, #3b82f6, #f97316);
  -webkit-background-clip:text;
  -webkit-text-fill-color:transparent;
  text-shadow:none;
}

    /* Notifications Widget */
    .notif-list-compact { display:flex; flex-direction:column; gap: 8px; }
    .notif-item {
  background:rgba(255, 255, 255, 0.02);
  padding: 12px;
  border-radius: 12px;
  display:flex;
  align-items:center;
  gap: 12px;
  border: 1px solid transparent;
  cursor:pointer;
  transition:all 0.2s;
}
    .notif-item:hover {
  border-color:rgba(59, 130, 246, 0.2);
  background:rgba(59, 130, 246, 0.05);
}
    .notif-item.expanded { border-color: #f97316; background:rgba(249, 115, 22, 0.1); }
    .ni-icon {
  width: 32px; height: 32px;
  background:rgba(59, 130, 246, 0.15);
  border-radius: 8px;
  display:grid; place-items:center;
  color: #3b82f6;
}
    .ni-icon.alert { color: #ef4444; background:rgba(239, 68, 68, 0.15); }
    .ni-icon svg { width: 16px; height: 16px; stroke:currentColor; fill:none; stroke-width: 2; }
    .ni-content { flex: 1; display:flex; flex-direction:column; }
    .ni-t { font-size: 0.8rem; font-weight: 600; color:var(--txt); }
    .ni-d { font-size: 0.7rem; color:var(--mut); }
    .ni-arr { color:var(--mut); font-size: 1.2rem; transition:transform .2s; }
    .notif-item.expanded.ni-arr { transform:rotate(90deg); color: #f97316; }

    /* ========== ROOMS SECTION - 4 COLUMN GRID ========== */
    .rooms-section {
      margin-top: 10px;
    }
    .section-header {
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .section-header h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--mut);
      text-transform: uppercase;
      letter-spacing: 1.5px;
    }

    .rooms-grid-4col {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }
    @media(max-width: 1600px) { .rooms-grid-4col { grid-template-columns: repeat(4, 1fr); } }
    @media(max-width: 1400px) { .rooms-grid-4col { grid-template-columns: repeat(3, 1fr); } }
    @media(max-width: 1000px) { .rooms-grid-4col { grid-template-columns: repeat(2, 1fr); } }
    @media(max-width: 600px) { .rooms-grid-4col { grid-template-columns: 1fr; } }

    .room-card-new {
  height: 120px;
  border-radius: 16px;
position:relative;
overflow:hidden;
cursor:pointer;
border: 1px solid rgba(255, 255, 255, 0.08);
transition:all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
    }
    .room-card-new:hover {
  transform:translateY(-4px) scale(1.02);
  border-color:rgba(249, 115, 22, 0.4);
  box-shadow:
  0 12px 40px rgba(0, 0, 0, 0.4),
    0 0 30px rgba(249, 115, 22, 0.15);
}
    
    .rcn-bg {
  position:absolute;
  inset: 0;
  background-size:cover;
  background-position:center;
  filter:brightness(0.7) saturate(1.1);
  transition:all .4s ease;
}
    .room-card-new:hover.rcn-bg {
  filter:brightness(0.85) saturate(1.2);
  transform:scale(1.08);
}
    
    .rcn-overlay {
  position:absolute;
  inset: 0;
  padding: 16px;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
  background:linear-gradient(to top,
    rgba(10, 14, 23, 0.95) 0%,
    rgba(10, 14, 23, 0.6) 40%,
    rgba(10, 14, 23, 0.2) 70%,
    transparent 100%
        );
}
    
    .rcn-top { display:flex; justify-content:flex-end; }
    .rcn-icon {
  background:linear-gradient(135deg, rgba(249, 115, 22, 0.8), rgba(59, 130, 246, 0.6));
  width: 36px;
  height: 36px;
  display:grid;
  place-items:center;
  border-radius: 10px;
  backdrop-filter:blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  font-size: 1rem;
}
    
    .rcn-bot h4 {
  margin: 0 0 8px;
  font-size: 1.25rem;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
  letter-spacing: 0.5px;
}
    .rcn-info {
  display:flex;
  gap: 16px;
  font-size: 0.85rem;
}
    .rcn-temp {
  color: #f97316;
  font-weight: 600;
  text-shadow: 0 0 10px rgba(249, 115, 22, 0.4);
}
    .rcn-humidity {
  color: #06b6d4;
  font-weight: 500;
}
    .rcn-status {
  color:rgba(255, 255, 255, 0.8);
  font-weight: 500;
}
    .rcn-status.locked { color: #22c55e; }

    /* Room Card Sensor Indicators */
    .rcn-sensors {
  display:flex;
  gap: 6px;
}
    .sensor-dot {
  width: 28px;
  height: 28px;
  background:rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  display:grid;
  place-items:center;
  transition:all 0.3s;
}
    .sensor-dot svg {
  width: 14px;
  height: 14px;
  fill:rgba(255, 255, 255, 0.3);
}
    .sensor-dot.active {
  background:rgba(34, 197, 94, 0.3);
  box-shadow: 0 0 10px rgba(34, 197, 94, 0.4);
}
    .sensor-dot.active svg { fill: #22c55e; }
    
    .sensor-dot.smoke.alert {
  background:rgba(239, 68, 68, 0.3);
  box-shadow: 0 0 15px rgba(239, 68, 68, 0.5);
  animation:pulse-alert 1s infinite;
}
    .sensor-dot.smoke.alert svg { fill: #ef4444; }
    
    .sensor-dot.water.alert {
  background:rgba(6, 182, 212, 0.3);
  box-shadow: 0 0 15px rgba(6, 182, 212, 0.5);
  animation:pulse-alert 1s infinite;
}
    .sensor-dot.water.alert svg { fill: #06b6d4; }

@keyframes pulse-alert {
  0%, 100% { transform:scale(1); }
  50% { transform:scale(1.1); }
}

    .rcn-icon.lights-on {
  background:linear-gradient(135deg, rgba(251, 191, 36, 0.9), rgba(249, 115, 22, 0.8));
  box-shadow: 0 0 20px rgba(251, 191, 36, 0.5);
}

    .room-card-new.has-alert {
  border-color:rgba(239, 68, 68, 0.5)!important;
  box-shadow: 0 0 30px rgba(239, 68, 68, 0.2), 0 4px 20px rgba(0, 0, 0, 0.3);
}
    .room-card-new.has-alert::after {
  content: '⚠️';
  position:absolute;
  top: 8px;
  left: 8px;
  font-size: 1.2rem;
  animation:bounce-alert 1s infinite;
}
@keyframes bounce-alert {
  0%, 100% { transform:translateY(0); }
  50% { transform:translateY(-3px); }
}

    /* Disabled room for child users */
    .room-card-new.disabled-room {
      opacity: 0.4;
      pointer-events: none;
      filter: grayscale(1);
    }
    .room-card-new.disabled-room::before {
      content: '🔒';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 2rem;
      z-index: 10;
      background: rgba(0, 0, 0, 0.8);
      border-radius: 50%;
      width: 60px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* ========== LEGACY STYLES (keep for compatibility) ========== */
    .cyber-grid { display:grid; grid-template-columns: 1.2fr 1fr 0.8fr; gap: 30px; align-items:start; }
@media(max-width: 1200px) { .cyber-grid { grid-template-columns: 1fr 1fr; } }
@media(max-width: 900px) { .cyber-grid { grid-template-columns: 1fr; } }
    
    .col-left, .col-mid, .col-right { display:flex; flex-direction:column; gap: 24px; }

    /* CARDS */
    .card { background:var(--bg-card); border: 1px solid var(--bord); border-radius: 24px; padding: 24px; backdrop-filter:blur(12px); }
    .section-title { font-size: 1rem; color:var(--mut); font-weight: 600; margin-bottom: -10px; }
    .card-head h4 { margin: 0; font-size: 0.95rem; font-weight: 600; }

    /* Old rooms grid (fallback) */
    .rooms-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap: 16px; }
    .room-card { height: 140px; border-radius: 20px; position:relative; overflow:hidden; cursor:pointer; border: 1px solid var(--bord); transition:transform .2s; }
    .room-card:hover { transform:scale(1.02); border-color:var(--pri); }
    .rc-bg { position:absolute; inset: 0; background-size:cover; background-position:center; filter:brightness(0.6); transition: .3s; }
    .room-card:hover.rc-bg { filter:brightness(0.8); scale: 1.05; }
    .rc-overlay {
  position:absolute; inset: 0; padding: 16px;
  display:flex; flex-direction:column; justify-content:space-between;
  background:linear-gradient(to top, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.6) 50%, transparent 100%);
}
    .rc-top { display:flex; justify-content:space-between; }
    .rc-icon { background:rgba(255, 255, 255, 0.1); width: 32px; height: 32px; display:grid; place-items:center; border-radius: 50%; backdrop-filter:blur(4px); }
    .rc-bot h4 {
  margin: 0 0 6px;
  font-size: 1.3rem; /* Larger Text */
  font-weight: 700;
  color: #fff;       /* Force White */
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.8); /* Shadow for contrast */
  letter-spacing: 0.5px;
}
    .rc-info {
  display:flex; gap: 10px;
  font-size: 0.85rem;
  color:rgba(255, 255, 255, 0.9); /* Brighter info text */
  font-weight: 500;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}

    /* MIDDLE COL */
    .smart-recs { display:flex; flex-direction:column; gap: 16px; }
    .card-head h4 { margin: 0; font-size: 0.95rem; font-weight: 600; }
    .rec-item { display:flex; align-items:center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--bord); }
    .rec-item:last-child { border-bottom:none; }
    .rec-icon { color:var(--pri); font-size: 1.2rem; }
    .rec-text { flex: 1; display:flex; flex-direction:column; }
    .rt-t { font-size: 0.85rem; font-weight: 500; }
    .rt-d { font-size: 0.75rem; color:var(--mut); }

    /* Scenes Visibility Enhancement */
    .scenes-circle-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap: 16px; }
    .scene-node {
  aspect-ratio: 1; border-radius: 50%;
  border: 2px solid var(--bord);
  background:var(--bg-card);
  color:var(--txt);
  cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap: 8px;
  transition:all .3s cubic-bezier(0.34, 1.56, 0.64, 1); /* Bouncy pop */
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05); /* Soft shadow */
}
    .scene-node:hover {
  transform:scale(1.05);
  border-color:var(--pri);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
}
    .scene-node.active, .scene-node.active-blue {
  border-color:var(--pri);
  background:var(--glass);
  box-shadow: 0 0 20px var(--pri);
  color:var(--pri);
  transform:scale(1.05);
}
    .sn-icon { font-size: 1.8rem; filter:drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1)); }
    .sn-lbl { font-size: 0.85rem; font-weight: 600; }


    .cam-preview { padding: 0; position:relative; overflow:hidden; height: 160px; }
    .cam-img { width: 100%; height: 100%; object-fit:cover; opacity: 0.6; }
    .cam-overlay { position:absolute; top: 16px; right: 16px; }
    .sys-badge { background:rgba(0, 0, 0, 0.6); padding: 4px 10px; border-radius: 6px; border: 1px solid var(--pri); font-size: 0.7rem; color:var(--pri); font-weight: 600; }
    .cam-label { position:absolute; bottom: 16px; left: 16px; display:flex; align-items:center; gap: 8px; font-weight: 600; font-size: 0.9rem; }
    .live-dot { width: 8px; height: 8px; background: #22c55e; border-radius: 50%; box-shadow: 0 0 8px #22c55e; }

    /* RIGHT COL */
    .chart-donut-wrap { height: 200px; position:relative; }
    .donut-center { position:absolute; inset: 0; display:grid; place-items:center; pointer-events:none; }
    .dc-val { font-size: 1.8rem; font-weight: 700; color:var(--pri); text-shadow: 0 0 15px var(--pri); }

    .notif-list-cyber { display:flex; flex-direction:column; gap: 12px; }
    .notif-cy { background:rgba(255, 255, 255, 0.03); padding: 12px; border-radius: 12px; display:flex; align-items:center; gap: 12px; border: 1px solid transparent; cursor:pointer; }
    .notif-cy:hover { border-color:var(--bord); }
    .nc-icon { width: 32px; height: 32px; background:rgba(255, 255, 255, 0.05); border-radius: 8px; display:grid; place-items:center; color:var(--pri); }
    .nc-icon.alert { color:var(--warn); background:rgba(244, 63, 94, 0.1); }
    .nc-icon svg { width: 18px; height: 18px; stroke:currentColor; fill:none; stroke-width: 2; }
    .nc-content { flex: 1; display:flex; flex-direction:column; }
    .nc-t { font-size: 0.85rem; font-weight: 600; }
    .nc-d { font-size: 0.75rem; color:var(--mut); }
    .nc-arr { color:var(--mut); font-weight: 700; transition:transform .3s; }
    .notif-cy.expanded { background:rgba(255, 255, 255, 0.08); border-color:var(--pri); }
    .notif-cy.expanded.nc-arr { transform:rotate(90deg); color:var(--pri); }

    .notif-detail { margin: -8px 0 12px 12px; padding: 12px; border-left: 2px solid var(--pri); background:rgba(0, 0, 0, 0.2); animation:slideDown 0.3s forwards; }
    .nd-row { display:flex; justify-content:space-between; align-items:center; font-size: 0.8rem; color: #cbd5e1; }
    .nd-val.dim { color:var(--mut); margin: 0 4px; }
    .nd-act { background:var(--pri); border:none; border-radius: 4px; padding: 2px 8px; font-size: 0.7rem; color: #000; font-weight: 700; cursor:pointer; }
    .nd-graph { width: 30px; height: 10px; background:linear-gradient(90deg, transparent, var(--pri)); opacity: 0.5; }

@keyframes slideDown { from { opacity: 0; transform:translateY(-10px); } to { opacity: 1; transform:translateY(0); } }

    /* TOGGLE SWITCH (Custom small) */
    .switch { position:relative; display:inline-block; width: 44px; height: 24px; }
  .switch.small { width: 36px; height: 18px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position:absolute; cursor:pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #334155; transition: .4s; border-radius: 34px; }
    .slider:before { position:absolute; content: ""; height: 16px; width: 16px; left: 4px; bottom: 4px; background-color:white; transition: .4s; border-radius: 50%; }
    .switch.small.slider:before { height: 12px; width: 12px; left: 3px; bottom: 3px; }
input:checked + .slider { background-color:var(--pri); box-shadow: 0 0 10px var(--pri); }
input:checked + .slider:before { transform:translateX(20px); }
    .switch.small input:checked + .slider:before { transform:translateX(18px); }

    /* --- DETAIL VIEW OVERLAY --- */
    /* --- DETAIL VIEW OVERLAY --- */
    .view-detail-overlay {
  position:fixed; inset: 0; z-index: 9999; /* Ensure top */
  background:rgba(0, 0, 0, 0.6); backdrop-filter:blur(8px);
  display:flex; align-items:center; justify-content:center;
}
    .detail-container {
  width: 90%; max-width: 1000px; max-height: 90vh; overflow-y:auto;
  background:var(--bg); /* Theme aware */
  border: 1px solid var(--bord);
  box-shadow: 0 20px 50px -10px rgba(0, 0, 0, 0.5);
  border-radius: 24px; padding: 40px;
  color:var(--txt);
}
    .detail-head { display:flex; justify-content:space-between; align-items:center; margin-bottom: 30px; border-bottom: 1px solid var(--bord); padding-bottom: 20px; }
    .back-btn { 
      background:rgba(255, 255, 255, 0.1); /* Visible bg */
      border: 1px solid var(--pri); /* Visible border */
      color:var(--txt); 
      padding: 10px 20px; 
      border-radius: 12px; 
      cursor:pointer; 
      display:flex; align-items:center; gap: 8px; 
      transition: .2s; 
      font-weight: 600;
      opacity: 1 !important; /* Force visible */
    }
    .back-btn:hover { background:var(--pri); color:#000; box-shadow: 0 0 15px var(--pri); }
    .back-btn svg { width: 20px; height: 20px; stroke:currentColor; fill:none; stroke-width: 2.5; }

    /* PRESERVED ANIMATION STYLES (from previous task) */
    .sensor-stack { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; }
    .sensor-card { min-height: 140px; display:flex; flex-direction:column; justify-content:space-between; position:relative; background:rgba(255, 255, 255, 0.03); border-radius: 16px; padding: 20px; border: 1px solid var(--bord); }
    
    .sc-head { display:flex; align-items:center; gap: 12px; font-weight: 600; color:var(--txt); }
    .sc-icon { width: 42px; height: 42px; background:rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; display:flex; align-items:center; justify-content:center; color:var(--pri); }
    .val-badge { margin-left:auto; background:rgba(0, 0, 0, 0.2); padding: 4px 8px; border-radius: 8px; font-size: 0.9rem; }
    .status-tag { margin-left:auto; font-size: 0.75rem; padding: 4px 8px; border-radius: 6px; background:rgba(255, 255, 255, 0.1); }
    .status-tag.leak { background:var(--warn); color: #fff; }
    .test-btn { margin-top: 10px; background:rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); padding: 8px; border-radius: 8px; color:var(--mut); cursor:pointer; font-size: 0.8rem; transition: .2s; }
    .test-btn:hover { background:var(--sec); color: #fff; }

    /* Mute button for sensors */
    .mute-btn { background:rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); padding: 6px 10px; border-radius: 8px; cursor:pointer; font-size: 1rem; transition: .2s; margin-left:auto; }
    .mute-btn:hover { background:var(--sec); transform:scale(1.1); }

    /* Alarm animation for motion sensor */
    .alarm-active { animation:pulse-alarm 1s infinite; }
@keyframes pulse-alarm {
  0%, 100% { border-color:rgba(244, 63, 94, 0.3); box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.7);
}
50% { border-color:rgba(244, 63, 94, 1); box-shadow: 0 0 0 10px rgba(244, 63, 94, 0); }
    }

    .range-bar { height: 6px; background:rgba(0, 0, 0, 0.2); border-radius: 4px; position:relative; margin: 20px 0; }
    .range-bar.fill { height: 100%; background:var(--pri); border-radius: 4px; box-shadow: 0 0 10px var(--pri); }
    .range-bar.knob { width: 16px; height: 16px; background: #fff; border-radius: 50%; position:absolute; top: -5px; transform:translateX(-50%); box-shadow: 0 0 10px #fff; }
    
    .circular-control { width: 120px; height: 120px; margin: 0 auto; position:relative; display:flex; align-items:center; justify-content:center; }
    .circular-control svg { width: 100%; height: 100%; transform:rotate(-90deg); }

    /* Light Sensor-Reduced circular control */
    .circular-control-large { width: 140px; height: 140px; margin: 15px auto; position:relative; display:flex; align-items:center; justify-content:center; }
    .circular-control-large svg { width: 100%; height: 100%; transform:rotate(-90deg); }

    /* Bulb visualization in center */
    .bulb-center { position:absolute; display:flex; align-items:center; justify-content:center; }
    .bulb-center svg { color: #fbbf24; filter:drop-shadow(0 0 8px #fbbf24); }
    .bulb-glow { position:absolute; width: 60px; height: 60px; background:radial-gradient(circle, rgba(251, 191, 36, 0.4) 0%, transparent 70%); border-radius: 50%; pointer-events:none; }
    
    .bg-ring { fill:none; stroke:rgba(255, 255, 255, 0.1); stroke-width: 8; }
    .prog-ring { fill:none; stroke:var(--pri); stroke-width: 8; stroke-linecap:round; transition:stroke-dashoffset 0.1s; filter:drop-shadow(0 0 4px var(--pri)); }
    .light-ring { stroke:url(#lightGradient); }
    .center-temp { font-size: 1.5rem; font-weight: 700; position:absolute; }

    /* REALISTIC BULB IMAGE */
    .bulb-center-image {
      position:absolute;
      top: 50%; left: 50%;
      transform:translate(-50%, -50%);
      width: 100px; /* Reduced from 140px */
      pointer-events:none;
      display:flex; justify-content:center;
    }
    .bulb-center-image img {
      width: 100%;
      filter:drop-shadow(0 0 20px rgba(251, 191, 36, 0.4));
      transition:filter 0.1s;
    }

    /* TEMP SLIDER ADVANCED */
    .temp-control-panel { padding: 0 10px; margin-top: 10px; }
    .temp-label-row { display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 8px; font-size: 0.8rem; color:var(--mut); }
    .t-current { font-size: 1.4rem; font-weight: 700; color:var(--txt); }
    
    .temp-slider-advanced { height: 12px; background:rgba(255, 255, 255, 0.1); border-radius: 6px; position:relative; cursor:pointer; }
    .temp-slider-fill-advanced { height: 100%; background:linear-gradient(90deg, #3b82f6, #ef4444); border-radius: 6px; position:absolute; left: 0; top: 0; }
    .temp-slider-thumb-advanced { width: 20px; height: 20px; background: #fff; border-radius: 50%; position:absolute; top: 50%; transform:translate(-50%, -50%); box-shadow: 0 0 10px rgba(0, 0, 0, 0.5); cursor:grab; }

    /* VIDEO OVERLAY CTRL */
    .video-overlay-ctrl {
      position:absolute; bottom: 16px; left: 0; right: 0;
      display:flex; justify-content:center;
      z-index: 10;
    }

    /* GENDER TOGGLE */
    .gender-toggle {
      position:absolute; top: 10px; right: 10px;
      background:rgba(0, 0, 0, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 8px;
      padding: 4px 8px;
      cursor:pointer;
      backdrop-filter:blur(4px);
      font-size: 1.2rem;
    }
    .gender-toggle:hover { background:rgba(255, 255, 255, 0.1); }

    /* VIZ STAGES-Sensor Animations */
    .viz-stage {
      height: 120px; width: 100%;
      background:radial-gradient(circle at center, #1e293b 0%, #020617 100%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow:inset 0 0 20px rgba(0, 0, 0, 0.5);
      border-radius: 12px; margin: 16px 0;
      position:relative; overflow:hidden;
      display:flex; align-items:center; justify-content:center;
    }
    /* Light Beam */
    .light-stage { flex-direction:column; justify-content:flex-start; }
    .lamp-socket { width: 32px; height: 14px; background: #334155; border-radius: 4px 4px 8px 8px; margin-top: 0; position:relative; z-index: 5; }
    .lamp-socket::after { content: ''; position:absolute; bottom: -8px; left: 50%; transform:translateX(-50%); width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 0 15px #fff; }
    .light-beam { width: 100%; height: 100%; position:absolute; top: 10px; left: 0; background:radial-gradient(ellipse at top, rgba(34, 211, 238, 0.6) 0%, rgba(34, 211, 238, 0.1) 40%, transparent 80%); filter:blur(8px); mix-blend-mode:screen; pointer-events:none; transition:opacity .3s; }

    /* Curtain */
    .curtain-stage { padding: 0; display:block; }
    .window-frame-fancy { position:absolute; inset: 8px; border: 4px solid #475569; background: #0f172a; overflow:hidden; }
    .window-bg-day { position:absolute; inset: 0; background:linear-gradient(180deg, #1e1b4b 0%, #312e81 100%); opacity: 0.8; }
    .curtain-fabric-l, .curtain-fabric-r { position:absolute; top: 0; bottom: 0; width: 50%; background:repeating-linear-gradient(90deg, #334155, #334155 4px, #1e293b 4px, #1e293b 8px); transition:transform 1.2s cubic-bezier(0.22, 1, 0.36, 1); z-index: 2; }
    .curtain-fabric-l { left: 0; transform-origin:left; } .curtain-fabric-r { right: 0; transform-origin:right; }
    .shut { transform:scaleX(1); } .curtain-fabric-l:not(.shut) { transform:scaleX(0.1); } .curtain-fabric-r:not(.shut) { transform:scaleX(0.1); }

    /* Curtain Controls */
    .curtain-controls { display:flex; justify-content:center; padding: 10px 0; }
    .btn-act-large {
  background:linear-gradient(135deg, #f97316, #ea580c);
  border:none;
  color: #fff;
  padding: 12px 24px;
  border-radius: 12px;
  cursor:pointer;
  font-weight: 600;
  font-size: 0.9rem;
  transition:all 0.3s;
  box-shadow: 0 4px 15px rgba(249, 115, 22, 0.3);
}
    .btn-act-large:hover { transform:translateY(-2px); box-shadow: 0 6px 20px rgba(249, 115, 22, 0.4); }
    .btn-act-large.active { background:linear-gradient(135deg, #3b82f6, #2563eb); box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3); }

    /* Water */
    .water-stage { display:block; }
    .pipe-horz { position:absolute; top: 30px; left: 0; right: 45%; height: 18px; background:linear-gradient(to bottom, #94a3b8, #475569); border-radius: 0 8px 8px 0; }
    .pipe-joint { position:absolute; top: 24px; right: 45%; width: 28px; height: 30px; background:linear-gradient(135deg, #64748b, #334155); border-radius: 6px; z-index: 2; }
    .pipe-vert { position:absolute; top: 40px; right: 46.5%; width: 14px; height: 40px; background:linear-gradient(to right, #475569, #94a3b8, #475569); z-index: 1; }
    .water-drop { width: 10px; height: 10px; background: #06b6d4; border-radius: 0 50% 50% 50%; transform:rotate(45deg); position:absolute; top: 75px; right: 47%; opacity: 0; box-shadow: 0 0 10px #06b6d4; }
    .d1 { animation:drop-fall 1.5s infinite ease-in; } .d2 { animation:drop-fall 1.5s 0.75s infinite ease-in; }
    .water-pool { position:absolute; bottom: 8px; left: 10%; right: 10%; height: 6px; background: #06b6d4; filter:blur(6px); border-radius: 50%; transform:scaleX(0); transition:transform 0.5s; opacity: 0.6; }
    .sensor-card.danger.water-pool { transform:scaleX(1); animation:ripple 2s infinite; }

    /* Smoke */
    .smoke-stage { background:radial-gradient(circle at center, #44403c, #1c1917); }
    .sensor-body-sm { width: 56px; height: 56px; background:linear-gradient(135deg, #57534e, #292524); border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.1); position:relative; z-index: 5; display:grid; place-items:center; }
    .led-indicator { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 8px #22c55e; }
    .led-indicator.flash { background: #ef4444; animation:blink-fast 0.2s infinite; }
    .smoke-cloud { position:absolute; inset: 0; z-index: 1; pointer-events:none; }
    .particle { position:absolute; background:radial-gradient(circle, rgba(255, 255, 255, 0.15) 0%, transparent 70%); border-radius: 50%; filter:blur(5px); animation:smoke-float 4s infinite linear; }
    .p1 { width: 100px; height: 100px; left: 10%; top: 50%; } .p2 { width: 80px; height: 80px; left: 50%; top: 40%; animation-delay: 1.5s; } .p3 { width: 90px; height: 90px; left: 30%; top: 60%; animation-delay: 3s; }
    .ppm-display { position:absolute; bottom: 10px; font-family: 'Courier New', monospace; color:rgba(255, 255, 255, 0.4); font-size: 0.75rem; letter-spacing: 2px; }
    .ppm-display.high { color: #fecaca; text-shadow: 0 0 15px #ef4444; }

    /* Motion */
    .motion-stage { background:radial-gradient(circle at center, #0f172a 0%, #000 100%); }
    .radar-grid { position:absolute; width: 100%; height: 100%; opacity: 0.3; }
    .radar-line-v { position:absolute; left: 50%; top: 0; bottom: 0; width: 1px; background:var(--pri); }
    .radar-line-h { position:absolute; top: 50%; left: 0; right: 0; height: 1px; background:var(--pri); }
    .radar-circle { position:absolute; top: 50%; left: 50%; transform:translate(-50%, -50%); border: 1px solid var(--pri); border-radius: 50%; } .c1 { width: 90px; height: 90px; }
    .radar-sweep { position:absolute; width: 180px; height: 180px; background:conic-gradient(from 0deg, transparent 240deg, rgba(34, 211, 238, 0.1) 320deg, rgba(34, 211, 238, 0.6) 360deg); border-radius: 50%; animation:radar-spin 2.5s linear infinite; mix-blend-mode:screen; }
    .target-dot { width: 10px; height: 10px; background: #f97316; border-radius: 50%; position:absolute; top: 35px; left: 75%; box-shadow: 0 0 15px #f97316; animation:pulse-target 1s infinite; }

@keyframes drop-fall { 0% { top: 80px; opacity: 1; transform:scale(1) rotate(- 45deg); } 100% { top: 100%; opacity: 0; transform:scale(0.5) rotate(- 45deg); } }
@keyframes ripple { 0%, 100% { opacity: 0.5; transform:scaleX(0.9); } 50% { opacity: 1; transform:scaleX(1); } }
@keyframes blink-fast { 50% { opacity: 0.3; } }
@keyframes smoke-float { 0% { transform:translateY(0) scale(1); opacity: 0.3; } 50% { opacity: 0.6; } 100% { transform:translateY(-30px) scale(1.5); opacity: 0; } }
@keyframes radar-spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
@keyframes pulse-target { 0% { transform:scale(1); opacity: 1; } 50% { transform:scale(1.5); opacity: 0.5; } 100% { transform:scale(1); opacity: 1; } }

    /* Video sensor wrapper for temperature */
    .video-sensor-wrapper { position:relative; width: 100%; height: 180px; border-radius: 8px; overflow:hidden; }
    .temp-overlay { position:absolute; top: 50%; left: 50%; transform:translate(-50%, -50%); font-size: 2.5rem; font-weight: 700; color: #fff; text-shadow: 0 0 20px rgba(255, 255, 255, 0.8), 0 0 40px var(--pri); pointer-events:none; }

    /* Lux value display for Light Sensor */
    .lux-value { text-align:center; font-size: 1.2rem; font-weight: 600; color:var(--txt); margin-top: 10px; }

    /* Bulb Circular Control-Consolidated & Reduced */
    .bulb-circular-control { width: 180px; height: 180px; margin: 20px auto; position:relative; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .bulb-circular-control svg { width: 100%; height: 100%; transform:rotate(-90deg); }
    .bulb-ring { stroke:url(#bulbGradient); stroke-width: 6; filter:drop-shadow(0 0 10px rgba(251, 191, 36, 0.7)); }

    /* Center Container-Perfectly Centered */
    .bulb-center-realistic { position:absolute; top: 50%; left: 50%; transform:translate(-50%, -45%); width: 80px; height: 120px; display:flex; flex-direction:column; align-items:center; pointer-events:none; z-index: 5; margin-top: 0; }

    /* Hanging Cord */
    .css-hanging-cord { width: 2px; height: 60px; background:linear-gradient(90deg, #444 0%, #666 50%, #333 100%); margin-bottom: 0; margin-top: -60px; position:absolute; top: 2px; z-index: 1; }

    /* Metallic Base */
    .css-bulb-base { width: 30px; height: 24px; background:linear-gradient(90deg, #5e5746 0%, #a89f85 20%, #c4bb9e 45%, #8f856d 70%, #5e5746 100%); border-radius: 4px 4px 0 0; position:relative; z-index: 5; box-shadow:inset 0 1px 2px rgba(255, 255, 255, 0.4), 0 4px 8px rgba(0, 0, 0, 0.6); margin-bottom: -2px; }
    .css-thread { width: 100%; height: 3px; background:linear-gradient(90deg, #423d33 0%, #756d5b 50%, #423d33 100%); margin-top: 5px; border-radius: 1px; box-shadow: 0 1px 0 rgba(255, 255, 255, 0.15); }

    /* Glass Bulb Body-Scaled Down */
    .css-bulb-glass { position:relative; width: 70px; height: 95px; background:radial-gradient(130% 130% at 30% 30%, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.01) 35%, rgba(255, 248, 220, 0.0) 60%, rgba(255, 255, 255, 0.05) 100%); border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%; box-shadow:inset 0 0 25px rgba(255,255,255,0.1), inset 10px 0 15px rgba(255,255,255,0.05), inset -10px 0 15px rgba(0,0,0,0.4); z-index: 4; overflow:hidden; transition:box-shadow 0.1s; border: 1px solid rgba(255,255,255,0.2); backdrop-filter:blur(0.5px); }

    /* Inner Glow (Gas) */
    .css-bulb-inner { position:absolute; top: 10%; left: 10%; width: 80%; height: 80%; background:radial-gradient(circle, rgba(255, 180, 60, 0.6) 0%, rgba(255, 120, 0, 0.2) 50%, transparent 75%); mix-blend-mode:color-dodge; transition:opacity 0.1s; filter:blur(8px); }

    /* Filament SVG */
    .css-bulb-filament { position:absolute; top: 25%; left: 25%; width: 50%; height: 50%; transition:opacity 0.1s, filter 0.1s; z-index: 6; }

    /* Glass Reflections */
    .css-bulb-reflection-left { position:absolute; top: 15%; left: 15%; width: 18px; height: 30px; background:linear-gradient(170deg, rgba(255, 255, 255, 0.8) 0%, rgba(255, 255, 255, 0) 100%); border-radius: 50%; transform:rotate(-20deg); filter:blur(1px); opacity: 0.8; }
    .css-bulb-reflection-right { position:absolute; top: 20%; right: 15%; width: 6px; height: 18px; background:linear-gradient(200deg, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0) 100%); border-radius: 50%; transform:rotate(20deg); filter:blur(0.5px); opacity: 0.6; }

    /* Light Beam Effect */
    .bulb-beam { position:absolute; bottom: -40px; left: 50%; transform:translateX(-50%); width: 140px; height: 100px; background:radial-gradient(ellipse at top, rgba(255, 200, 80, 0.15) 0%, transparent 70%); filter:blur(15px); pointer-events:none; transition:opacity 0.1s; mix-blend-mode:screen; z-index: 1; }

    /* Brightness Value Below */
    .brightness-value-center { text-align:center; font-size: 1.3rem; font-weight: 700; color: #fbbf24; margin-top: 15px; text-shadow: 0 0 10px rgba(251, 191, 36, 0.5); }
    .brightness-hint { text-align:center; font-size: 0.75rem; color: #6ee7b7; font-weight: 400; margin-top: 5px; opacity: 0.8; letter-spacing: 0.5px; }

    /* Advanced Temperature Control */
    .temp-control-advanced { margin-top: 15px; padding: 15px; }

    /* Min / Current / Max Labels */
    .temp-labels { display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 8px; }
    .temp-label-item { text-align:center; flex: 1; }
    .temp-label-item.current { flex: 1.5; }
    .temp-label-title { font-size: 0.65rem; color:var(--mut); text-transform:uppercase; letter-spacing: 0.5px; margin-bottom: 2px; }
    .temp-label-value { font-size: 0.9rem; font-weight: 600; }
    .temp-label-value-large { font-size: 1.5rem; font-weight: 700; color: #fbbf24; text-shadow: 0 0 10px rgba(251, 191, 36, 0.5); }

    /* Advanced Slider-Compact Pill Shape */
    .temp-slider-advanced { padding: 5px 0; cursor:pointer; margin: 15px 0; }
    .temp-slider-track-advanced { position:relative; height: 32px; background:rgba(30, 30, 30, 0.9); border-radius: 20px; overflow:visible; }
    .temp-slider-fill-advanced { position:absolute; height: 100%; background:linear-gradient(90deg, #3b82f6 0%, #8b5cf6 50%, #ef4444 100%); border-radius: 20px; transition:width 0.1s; box-shadow: 0 0 20px rgba(139, 92, 246, 0.5), inset 0 2px 8px rgba(255, 255, 255, 0.1); }
    .temp-slider-thumb-advanced { position:absolute; top: 50%; transform:translate(-50%, -50%); width: 28px; height: 28px; background:radial-gradient(circle, #ffffff 0%, #f0f0f0 100%); border-radius: 50%; box-shadow: 0 0 15px rgba(255, 255, 255, 0.8), 0 0 30px rgba(139, 92, 246, 0.5), 0 3px 8px rgba(0, 0, 0, 0.3); transition:left 0.1s; cursor:grab; border: 2px solid rgba(255, 255, 255, 0.8); }
    .temp-slider-thumb-advanced:active { cursor:grabbing; transform:translate(-50%, -50%) scale(1.15); box-shadow: 0 0 25px rgba(255, 255, 255, 1), 0 0 50px rgba(139, 92, 246, 0.7); }

    /* Unified Video Wrapper for Alignment */
    .video-sensor-wrapper {
      height: 180px; /* Reduced from 240px */
      position:relative;
      width: 100%;
      border-radius: 12px;
      overflow:hidden;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    /* Comfort Zone Indicators */
    .temp-zones { display:flex; justify-content:space-between; margin-top: 12px; padding: 0 10px; }
    .temp-zone { display:flex; align-items:center; gap: 6px; font-size: 0.8rem; color:var(--mut); }
    .zone-icon { font-size: 1.1rem; }
    .zone-label { font-weight: 500; }

    /* VIZ STAGES (Preserved & Adapted) */
    .viz-stage {
  height: 120px; width: 100%;
  background:radial-gradient(circle at center, #1e293b 0%, #020617 100%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow:inset 0 0 20px rgba(0, 0, 0, 0.5);
  border-radius: 12px; margin: 16px 0;
  position:relative; overflow:hidden;
  display:flex; align-items:center; justify-content:center;
}
    /* Light Beam */
    .light-stage { flex-direction:column; justify-content:flex-start; }
    .lamp-socket { width: 32px; height: 14px; background: #334155; border-radius: 4px 4px 8px 8px; margin-top: 0; position:relative; z-index: 5; }
    .lamp-socket::after { content: ''; position:absolute; bottom: -8px; left: 50%; transform:translateX(-50%); width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 0 15px #fff; }
    .light-beam { width: 100%; height: 100%; position:absolute; top: 10px; left: 0; background:radial-gradient(ellipse at top, rgba(34, 211, 238, 0.6) 0%, rgba(34, 211, 238, 0.1) 40%, transparent 80%); filter:blur(8px); mix-blend-mode:screen; pointer-events:none; transition:opacity .3s; }

    /* Curtain */
    .curtain-stage { padding: 0; display:block; }
    .window-frame-fancy { position:absolute; inset: 8px; border: 4px solid #475569; background: #0f172a; overflow:hidden; }
    .window-bg-day { position:absolute; inset: 0; background:linear-gradient(180deg, #1e1b4b 0%, #312e81 100%); opacity: 0.8; }
    .curtain-fabric-l, .curtain-fabric-r { position:absolute; top: 0; bottom: 0; width: 50%; background:repeating-linear-gradient(90deg, #334155, #334155 4px, #1e293b 4px, #1e293b 8px); transition:transform 1.2s cubic-bezier(0.22, 1, 0.36, 1); z-index: 2; }
    .curtain-fabric-l { left: 0; transform-origin:left; } .curtain-fabric-r { right: 0; transform-origin:right; }
    .shut { transform:scaleX(1); } .curtain-fabric-l:not(.shut) { transform:scaleX(0.1); } .curtain-fabric-r:not(.shut) { transform:scaleX(0.1); }

    /* Water */
    .water-stage { display:block; }
    .pipe-horz { position:absolute; top: 30px; left: 0; right: 45%; height: 18px; background:linear-gradient(to bottom, #94a3b8, #475569); border-radius: 0 8px 8px 0; }
    .pipe-joint { position:absolute; top: 24px; right: 45%; width: 28px; height: 30px; background:linear-gradient(135deg, #64748b, #334155); border-radius: 6px; z-index: 2; }
    .pipe-vert { position:absolute; top: 40px; right: 46.5%; width: 14px; height: 40px; background:linear-gradient(to right, #475569, #94a3b8, #475569); z-index: 1; }
    .water-drop { width: 10px; height: 10px; background: #06b6d4; border-radius: 0 50% 50% 50%; transform:rotate(45deg); position:absolute; top: 75px; right: 47%; opacity: 0; box-shadow: 0 0 10px #06b6d4; }

    /* Custom Large Action Button for Bottom Controls */
    .btn-act-large {
  width: 100%;
  padding: 12px;
  background:var(--pri); /* Always Primary (Yellow) */
  border: 2px solid var(--pri);
  border-radius: 12px;
  color: #0f172a; /* Dark text for contrast */
  font-weight: 700;
  cursor:pointer;
  transition:all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  text-transform:uppercase;
  letter-spacing: 1px;
  box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
  position:relative;
  overflow:hidden;
}
    .btn-act-large:hover {
  background: #f97316; /* Orange on hover */
  border-color: #f97316;
  transform:translateY(-2px);
  box-shadow: 0 8px 25px rgba(249, 115, 22, 0.5);
}
    .btn-act-large:active {
  transform:translateY(0);
  box-shadow: 0 2px 8px rgba(251, 191, 36, 0.3);
}
    
    .d1 { animation:drop-fall 1.5s infinite ease-in; } .d2 { animation:drop-fall 1.5s 0.75s infinite ease-in; }
    .water-pool { position:absolute; bottom: 8px; left: 10%; right: 10%; height: 6px; background: #06b6d4; filter:blur(6px); border-radius: 50%; transform:scaleX(0); transition:transform 0.5s; opacity: 0.6; }
    .sensor-card.danger.water-pool { transform:scaleX(1); animation:ripple 2s infinite; }

    /* Smoke */
    .smoke-stage { background:radial-gradient(circle at center, #44403c, #1c1917); }
    .sensor-body-sm { width: 56px; height: 56px; background:linear-gradient(135deg, #57534e, #292524); border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.1); position:relative; z-index: 5; display:grid; place-items:center; }
    .led-indicator { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 8px #22c55e; }
    .led-indicator.flash { background: #ef4444; animation:blink-fast 0.2s infinite; }
    .smoke-cloud { position:absolute; inset: 0; z-index: 1; pointer-events:none; }
    .particle { position:absolute; background:radial-gradient(circle, rgba(255, 255, 255, 0.15) 0%, transparent 70%); border-radius: 50%; filter:blur(5px); animation:smoke-float 4s infinite linear; }
    .p1 { width: 100px; height: 100px; left: 10%; top: 50%; } .p2 { width: 80px; height: 80px; left: 50%; top: 40%; animation-delay: 1.5s; } .p3 { width: 90px; height: 90px; left: 30%; top: 60%; animation-delay: 3s; }
    .ppm-display { position:absolute; bottom: 10px; font-family: 'Courier New', monospace; color:rgba(255, 255, 255, 0.4); font-size: 0.75rem; letter-spacing: 2px; }
    .ppm-display.high { color: #fecaca; text-shadow: 0 0 15px #ef4444; }

    /* Motion */
    .motion-stage { background:radial-gradient(circle at center, #0f172a 0%, #000 100%); }
    .radar-grid { position:absolute; width: 100%; height: 100%; opacity: 0.3; }
    .radar-line-v { position:absolute; left: 50%; top: 0; bottom: 0; width: 1px; background:var(--pri); }
    .radar-line-h { position:absolute; top: 50%; left: 0; right: 0; height: 1px; background:var(--pri); }
    .radar-circle { position:absolute; top: 50%; left: 50%; transform:translate(-50%, -50%); border: 1px solid var(--pri); border-radius: 50%; } .c1 { width: 90px; height: 90px; }
    .radar-sweep { position:absolute; width: 180px; height: 180px; background:conic-gradient(from 0deg, transparent 240deg, rgba(34, 211, 238, 0.1) 320deg, rgba(34, 211, 238, 0.6) 360deg); border-radius: 50%; animation:radar-spin 2.5s linear infinite; mix-blend-mode:screen; }
    .target-dot { width: 10px; height: 10px; background:var(--warn); border-radius: 50%; position:absolute; top: 35px; left: 75%; box-shadow: 0 0 15px var(--warn); animation:pulse-target 1s infinite; }

@keyframes drop-fall { 0% { top: 80px; opacity: 1; transform:scale(1) rotate(- 45deg); } 100% { top: 100%; opacity: 0; transform:scale(0.5) rotate(- 45deg); } }
@keyframes ripple { 0%, 100% { opacity: 0.5; transform:scaleX(0.9); } 50% { opacity: 1; transform:scaleX(1); } }
@keyframes blink-fast { 50% { opacity: 0.3; } }
@keyframes smoke-float { 0% { transform:translateY(0) scale(1); opacity: 0.3; } 50% { opacity: 0.6; } 100% { transform:translateY(-30px) scale(1.5); opacity: 0; } }
@keyframes radar-spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
@keyframes pulse-target { 0% { transform:scale(1); opacity: 1; } 50% { transform:scale(1.5); opacity: 0.5; } 100% { transform:scale(1); opacity: 1; } }

    /* Analytics Section */
    .sensor-analytics-section {
  grid-column: 1 / -1; margin-top: 20px;
  background:var(--bg-card); border: 1px solid var(--bord);
  border-radius: 20px; padding: 24px;
  backdrop-filter:blur(10px);
}
    .sa-header { display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px; }
    .sa-header h3 { margin: 0; font-size: 1.1rem; }
    .sa-filters { display:flex; gap: 8px; background:rgba(0, 0, 0, 0.2); padding: 4px; border-radius: 12px; }
    .filter-btn { background:transparent; border:none; color:var(--mut); padding: 6px 16px; border-radius: 8px; cursor:pointer; font-size: 0.8rem; transition: .2s; }
    .filter-btn.active { background:var(--bg); color:var(--pri); font-weight: 600; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); }
    
    .sa-content { display:flex; gap: 30px; flex-wrap:wrap; }
    .sa-chart-container { flex: 2; min-width: 300px; height: 320px; background:rgba(255, 255, 255, 0.02); border-radius: 16px; padding: 16px; position:relative; }
    .sa-table-container { flex: 1; min-width: 300px; height: 320px; overflow:hidden; display:flex; flex-direction:column; }
    .sa-table-container h4 { margin: 0 0 12px; font-size: 0.95rem; color:var(--mut); }
    
    .table-scroll { flex: 1; overflow-y:auto; }
    .cyber-table { width: 100%; border-collapse:collapse; font-size: 0.85rem; }
    .cyber-table th { text-align:left; padding: 10px; color:var(--mut); font-weight: 500; position:sticky; top: 0; background:var(--bg-card); z-index: 10; }
    .cyber-table td { padding: 10px; border-bottom: 1px solid var(--bord); color:var(--txt); }
    .cyber-table.crit { color:var(--warn); font-weight: 700; }
    .cyber-table.warn { color: #facc15; }
    .status-pill { background:rgba(255, 255, 255, 0.05); padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; }

@media(max-width: 1000px) {
        .cyber-grid { grid-template-columns: 1fr; }
        .col-left, .col-mid, .col-right { grid-column:auto; }
}

    /* --- LIGHT THEME OVERRIDES - MODERN & ELEGANT --- */
    .cyber-shell[data-theme='light'] {
  background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
  color: #1e293b;
}

    /* Section Headers */
    .cyber-shell[data-theme='light'] .section-header h3 {
  color: #0f172a;
  font-weight: 700;
  text-shadow: none;
}

    /* Room Cards - Elegant Glass Design */
    .cyber-shell[data-theme='light'] .room-card-new {
  background: linear-gradient(145deg, rgba(255,255,255,0.98), rgba(248,250,252,0.95));
  border: 1px solid rgba(203,213,225,0.4);
  box-shadow: 0 10px 30px rgba(15,23,42,0.08), 0 4px 10px rgba(15,23,42,0.04);
}
    .cyber-shell[data-theme='light'] .room-card-new:hover {
  transform: translateY(-4px);
  box-shadow: 0 15px 40px rgba(15,23,42,0.12), 0 6px 15px rgba(59,130,246,0.1);
  border-color: rgba(59,130,246,0.4);
}

    /* Room Card Content */
    .cyber-shell[data-theme='light'] .rcn-bot h4 {
  color: #ffffff;
  text-shadow: 0 2px 4px rgba(0,0,0,0.3);
}
    .cyber-shell[data-theme='light'] .rcn-info {
  color: rgba(255,255,255,0.95);
}

    /* Notifications - Sleek Cards */
    .cyber-shell[data-theme='light'] .notif-item {
  background: rgba(255,255,255,0.9);
  border: 1px solid rgba(203,213,225,0.3);
  box-shadow: 0 4px 12px rgba(15,23,42,0.06);
}
    .cyber-shell[data-theme='light'] .notif-item:hover {
  background: rgba(255,255,255,1);
  border-color: rgba(59,130,246,0.3);
  box-shadow: 0 6px 16px rgba(59,130,246,0.1);
}
    .cyber-shell[data-theme='light'] .ni-t {
  color: #0f172a;
  font-weight: 600;
}
    .cyber-shell[data-theme='light'] .ni-d {
  color: #64748b;
}

    /* Recommendations */
    .cyber-shell[data-theme='light'] .rec-item {
  background: rgba(255,255,255,0.9);
  border: 1px solid rgba(203,213,225,0.3);
  box-shadow: 0 2px 8px rgba(15,23,42,0.04);
}
    .cyber-shell[data-theme='light'] .rec-item:hover {
  background: rgba(255,255,255,1);
  box-shadow: 0 4px 12px rgba(59,130,246,0.08);
}
    .cyber-shell[data-theme='light'] .rt-t {
  color: #0f172a;
}
    .cyber-shell[data-theme='light'] .rt-d {
  color: #64748b;
}

    /* Quick Action Buttons */
    .cyber-shell[data-theme='light'] .act-btn {
  background: linear-gradient(145deg, rgba(255,255,255,0.95), rgba(248,250,252,0.9));
  border: 1px solid rgba(203,213,225,0.3);
  color: #1e293b;
  box-shadow: 0 2px 8px rgba(15,23,42,0.06);
}
    .cyber-shell[data-theme='light'] .act-btn:hover {
  background: linear-gradient(145deg, rgba(255,255,255,1), rgba(248,250,252,1));
  border-color: rgba(59,130,246,0.3);
  box-shadow: 0 4px 12px rgba(59,130,246,0.1);
}
    .cyber-shell[data-theme='light'] .act-btn.active {
  background: linear-gradient(135deg, rgba(59,130,246,0.1), rgba(59,130,246,0.05));
  border-color: rgba(59,130,246,0.4);
  color: #3b82f6;
}

    /* --- TOP WIDGETS UNIFIED (Oval & Colorful) --- */
    .top-widgets-row {
       display: grid; grid-template-columns: 1fr 2fr; gap: 16px;
    }
    .top-widgets-row .widget-card {
       border-radius: 35px; /* OVAL SHAPE */
       border: 3px solid transparent; /* Space for gradient border */
       background: 
           linear-gradient(var(--bg-card), var(--bg-card)) padding-box, /* Inner bg */
           linear-gradient(135deg, rgba(59, 130, 246, 0.5), rgba(139, 92, 246, 0.5)) border-box; /* Border gradient */
       box-shadow: 0 15px 40px rgba(0, 0, 0, 0.2);
       transition: transform 0.3s, box-shadow 0.3s;
    }
    .top-widgets-row .widget-card:hover {
       transform: translateY(-5px);
       box-shadow: 0 20px 50px rgba(59, 130, 246, 0.2);
       background: 
           linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
           linear-gradient(135deg, #3b82f6, #8b5cf6) border-box; /* Brighter on hover */
    }

    /* Distinct Gradients for each widget for "Unique & Elegant" feel */
    .recs-widget {
        background: 
           linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
           linear-gradient(135deg, #10b981, #3b82f6) border-box !important;
    }
    .energy-widget {
        background: 
           linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
           linear-gradient(135deg, #f59e0b, #ef4444) border-box !important;
    }
    .notif-widget {
        background: 
           linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
           linear-gradient(135deg, #ec4899, #8b5cf6) border-box !important;
    }

    /* CHILD THEME OVERRIDES */
    :host-context(.child-theme) .top-widgets-row .widget-card {
       border-width: 4px;
       border-radius: 40px;
       box-shadow: 0 10px 25px rgba(255, 154, 158, 0.3);
    }
    :host-context(.child-theme) .top-widgets-row .widget-card:hover {
       transform: scale(1.02);
       box-shadow: 0 15px 35px rgba(255, 154, 158, 0.5);
    }
    
    /* Adjust Widget Headers for Oval Shape */
    .widget-header { padding: 20px 25px 0; }
    .widget-header h3, .widget-header h4 { font-size: 1.1rem; opacity: 0.9; }

    /* Weather Widget - Theme Responsive */
    .qa-weather {
      background:linear-gradient(135deg, rgba(249, 115, 22, 0.15), rgba(59, 130, 246, 0.1));
      padding: 16px;
      border-radius: 16px;
      display:flex;
      align-items:center;
      gap: 12px;
      border: 1px solid rgba(249, 115, 22, 0.2);
    }

    /* Weather Row Styles */
    .weather-row {
      display:flex; gap: 8px; overflow-x:auto; padding-bottom: 4px;
      margin-top: 10px; border-top: 1px solid rgba(255, 255, 255, 0.1); padding-top: 10px;
    }
    .wr-item {
      display:flex; flex-direction:column; align-items:center; min-width: 40px;
    }
    .wr-d { font-size: 0.7rem; color:var(--mut); }
    .wr-i { font-size: 1.2rem; margin: 2px 0; }
    .wr-t { font-size: 0.8rem; font-weight: 600; }

`]
})
export class HomeComponent implements OnInit, OnDestroy, AfterViewInit {
  isStudyMode = signal(false);
  loading = signal(false);
  currentDate = signal(new Date());
  tempUnit = signal<'C' | 'F'>('C');

  // Cyber States
  securityArmed = signal(false);
  ovenActive = signal(false);
  evCharging = signal(false);
  goodMode = signal(false);
  cinemaMode = signal(false);

  moodLighting = signal(false);
  expandedNotifId = signal<string | null>(null);
  isListening = signal(false);
  showVoiceModal = signal(false);

  // DASHBOARD DATA
  notifications = signal<NotificationDto[]>([]);
  energyStats = signal<EnergyStatsDto[]>([]);
  recommendations = signal<RecommendationDto[]>([]);
  weather7Days = signal<any[]>([]);
  currentWeather = signal<any>({ icon: '☀️', temp: 0, desc: 'Loading' });

  // Sensor Analytics
  historyData = signal<any[]>([]);
  private _cachedHistoryPath: string = '';
  private _cachedHistoryGradientPath: string = '';
  selectedHistorySensor = signal<string>('Temperature Sensor');
  selectedTimeRange = signal<string>('1h');
  sensorFlowData = signal<any[]>([]);
  minVal = signal<number | null>(null);
  maxVal = signal<number | null>(null);
  avgVal = signal<number | null>(null);
  chartUpdateKey = signal(0); // Force SVG re-render

  // CHILD STATS
  childStats = signal({
    stars: 0,
    studyTime: 0,
    tasks: [] as any[],
    mood: 'happy'
  });

  // Dependencies
  public api = inject(DashboardApiService);
  public themeService = inject(ThemeService);
  private route = inject(ActivatedRoute);
  private ngZone = inject(NgZone);
  private router = inject(Router);
  public authService = inject(AuthService);
  private http = inject(HttpClient);
  private elementRef = inject(ElementRef);
  private datePipe = inject(DatePipe);
  private subAccountService = inject(SubAccountService);
  private deviceService = inject(DeviceService);

  theme$ = this.themeService.theme$;
  theme = toSignal(this.theme$);
  currentUser$ = this.authService.currentUser$;
  currentUser = toSignal(this.currentUser$);

  get isChildUser(): boolean {
    return this.currentUser()?.role === 'Child';
  }

  get userRole(): string {
    const role = this.currentUser()?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  canControlRoom(roomId: string | undefined): boolean {
    if (!roomId) return false;
    return this.authService.canAccessRoom(roomId);
  }

  private subs = new Subscription();
  private initialRooms: RoomVM[] = [];

  // Child Stats handled by signal above

  // Study Timer
  activeTask = signal<any>(null);
  timerInterval: any;
  timeLeft = signal(0); // seconds

  loadChildStats() {
    if (!this.currentUser()?.preferences) return;
    try {
      const prefs = JSON.parse(this.currentUser()!.preferences!);
      if (prefs.childStats) {
        this.childStats.set(prefs.childStats);
        if (!this.childStats().tasks) {
          this.childStats.update(s => ({ ...s, tasks: [] }));
        }
      }
    } catch (e) {
      console.error('Failed to parse child stats', e);
    }
  }

  saveChildStats() {
    const user = this.currentUser();
    if (!user) return;
    let prefs: any = {};
    try {
      if (user.preferences) {
        prefs = JSON.parse(user.preferences);
      }
    } catch { }
    prefs.childStats = this.childStats();
    this.authService.updateUserPreferences(user.id, prefs).subscribe();
  }

  startTaskTimer(task: any) {
    if (this.activeTask() && this.activeTask().id !== task.id) {
      if (!confirm('Switch tasks? Current timer will stop.')) return;
      this.stopTimer();
    }

    if (task.status === 'approved' || task.status === 'pending') return;

    this.activeTask.set(task);
    this.isStudyMode.set(true);

    if (task.remainingTime && task.remainingTime > 0) {
      this.timeLeft.set(task.remainingTime);
    } else {
      this.timeLeft.set(task.duration * 60);
    }

    task.status = 'in_progress';
    this.saveChildStats();

    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.timeLeft.update(t => t - 1);
      if (this.timeLeft() % 60 === 0) {
        task.remainingTime = this.timeLeft();
        this.saveChildStats();
      }

      if (this.timeLeft() <= 0) {
        this.completeTask(task);
      }
    }, 1000);
  }

  stopTimer() {
    clearInterval(this.timerInterval);
    this.isStudyMode.set(false);
    if (this.activeTask()) {
      this.activeTask().remainingTime = this.timeLeft();
      this.activeTask().status = 'todo';
      this.activeTask.set(null);
    }
    this.saveChildStats();
  }

  completeTask(task: any) {
    clearInterval(this.timerInterval);
    this.isStudyMode.set(false);
    this.activeTask.set(null);

    task.status = 'pending';
    this.saveChildStats();

    alert(`Time's up! ' ${task.text}' is marked as DONE. \nAsk your parent to approve it for STARS! 🌟`);
  }

  toggleTask(task: any) {
    if (task.status === 'approved') return;
    task.status = task.status === 'pending' ? 'todo' : 'pending';
    this.saveChildStats();
  }

  addTask(text: string, durationStr: string) {
    if (!text) return;
    const duration = parseInt(durationStr) || 10;
    this.childStats.update(s => ({
      ...s,
      tasks: [...s.tasks, {
        id: Date.now(),
        text: text,
        duration: duration,
        status: 'todo'
      }]
    }));
    this.saveChildStats();
  }

  formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }


  // ...

  ngOnInit() {
    this.selectedRoom.set(null);
    this.reloadAll();

    // Capture initial state of rooms (hardcoded templates) to prevent destructive filtering
    this.initialRooms = JSON.parse(JSON.stringify(this.rooms()));

    // SYNC ROOMS FROM DATABASE
    this.subs.add(
      combineLatest([
        this.subAccountService.getAll(),
        this.currentUser$
      ]).subscribe(([dbRooms, user]) => {
        // Always start from the template, not the currently displayed (potentially filtered) list
        let workingRooms: RoomVM[] = JSON.parse(JSON.stringify(this.initialRooms));

        if (!dbRooms) dbRooms = [];

        // 1. Update existing hardcoded rooms with Real IDs (Case Insensitive Match)
        workingRooms.forEach(localRoom => {
          const match = dbRooms.find(r => r.name.toLowerCase().trim() === localRoom.name.toLowerCase().trim());
          if (match) {
            localRoom.id = match.id;
          }
        });

        // 2. Add any new rooms from DB that aren't in local list
        const localNames = workingRooms.map(r => r.name.toLowerCase().trim());
        const newRooms = dbRooms.filter(r => !localNames.includes(r.name.toLowerCase().trim()));

        newRooms.forEach(newRoom => {
          workingRooms.push({
            id: newRoom.id,
            name: newRoom.name,
            subtitle: newRoom.description || 'Smart Room',
            imageUrl: 'https://images.unsplash.com/photo-1556910103-1c02745a30bf?auto=format&fit=crop&w=600&q=80',
            temp: 21, humidity: 40, motion: false, smoke: false, leak: false, lights: false, curtainOpen: false, doorLocked: false
          });
        });

        // 3. Filter for Child User (Use AuthService method)
        this.rooms.set(this.authService.getAccessibleRooms(workingRooms));
      })
    );

    this.loadRecommendations();

    if (this.isChildUser) {
      this.loadChildStats();
    }

    // Load Prefs
    this.subs.add(this.authService.getPreferences().subscribe(prefs => {
      if (prefs?.tempUnit) this.tempUnit.set(prefs.tempUnit);
      if (prefs?.gender) this.userGender.set(prefs.gender);

      // Fun Settings Logic
      // 'voiceCommands' map to Sound Effects for Child
      if (prefs?.voiceCommands !== undefined) this.soundEnabled.set(prefs.voiceCommands);
      // 'notifications' map to Pop-up Alerts
      if (prefs?.notifications !== undefined) this.alertsEnabled.set(prefs.notifications);
    }));

    // Load Dashboard Data
    this.getWeatherData(); // Fetch live weather
    this.subs.add(this.api.getNotifications().subscribe(n => {
      this.notifications.set(n);
      // Show alert if new notification arrives and alerts enabled (simplified check)
      if (this.alertsEnabled() && n.length > 0) {
        // Just toast the latest one if it's new, or generic. 
        // For now, let's just log or show generic to avoid spam on load.
        // real implementation would track 'seen' IDs. 
        // We'll skip auto-toast on load to prevent spam.
      }
    }));
    this.subs.add(this.api.getEnergyStats().subscribe(e => {
      this.energyStats.set(e);
      this.initEnergyChart();
    }));

    this.initAnalytics();

    // Load initial sensor history immediately
    this.fetchSensorHistory('Temperature');

    this.loadDevices();

    // Auto-refresh sensor data every 2 seconds
    this.historyPollingInterval = setInterval(() => {
      this.refreshLiveReadings();

      // Also update graph if a sensor is selected (every 2s is fine for live graph)
      if (this.selectedHistorySensor()) {
        this.fetchSensorHistory(this.selectedHistorySensor());
      }
    }, 2000);
  }

  // Poll for latest sensor data (optimized for frequent updates)
  async refreshLiveReadings() {
    try {
      const response = await fetch('http://localhost:5083/api/Readings/latest');
      if (!response.ok) return;

      // API returns: { deviceName: '...', value: 123, ... } (camelCase from backend)
      const readings: Array<{ deviceName: string, value: number }> = await response.json();

      readings.forEach(r => {
        const stats = this.deviceStats.get(r.deviceName);
        if (stats) {
          // Update current value
          stats.current = r.value;
          // Simple min/max update
          if (r.value < stats.min) stats.min = r.value;
          if (r.value > stats.max) stats.max = r.value;
        } else {
          // Initialize if missing
          this.deviceStats.set(r.deviceName, {
            min: r.value,
            max: r.value,
            avg: r.value,
            current: r.value
          });
        }
      });
    } catch (e) {
      // Create minimal noise if polling fails
    }
  }

  loadDevices() {
    this.deviceService.getMyDevices().subscribe((data: Device[]) => {
      this.devices.set(data);

      // Fetch stats for all sensors (Temp, Humidity, etc.)
      const sensors = data.filter(d => this.isSensor(d) && (
        d.sensorType === 'Heat' ||
        d.sensorType === 'Humidity' ||
        d.name.toLowerCase().includes('temp') ||
        d.name.toLowerCase().includes('humidity')
      ));

      sensors.forEach(sensor => {
        this.fetchDeviceStats(sensor.name);
      });

      if (this.selectedRoom()) {
        this.roomDevices.set(this.devices().filter(d => d.subAccountId === this.selectedRoom()!.id));
      }
    });
  }

  filterRoomsForChild() {
    const user = this.authService.currentUser;
    if (!user?.allowedRoomIds || user.allowedRoomIds.length === 0) {
      console.log('Child user has no allowed rooms, showing all rooms');
      return;
    }

    console.log('Filtering rooms for child user. Allowed rooms:', user.allowedRoomIds);
    console.log('Available rooms before filter:', this.rooms().map(r => ({ id: r.id, name: r.name })));

    // Filter rooms to only show allowed ones
    this.rooms.set(this.rooms().filter(room => {
      const isAllowed = user.allowedRoomIds!.includes(room.id);
      console.log(`Room ${room.name} (${room.id}): ${isAllowed ? 'ALLOWED' : 'BLOCKED'}`);
      return isAllowed;
    }));

    console.log('Available rooms after filter:', this.rooms().map(r => ({ id: r.id, name: r.name })));
  }

  // Settings Flags
  userGender = signal<'male' | 'female'>('male');
  soundEnabled = signal(true);
  alertsEnabled = signal(true);


  playClickSound() {
    if (!this.soundEnabled()) return;
    try {
      const audio = new Audio('assets/ding.mp3');
      audio.volume = 0.5;
      audio.play().catch(e => console.warn('Audio play failed', e));
    } catch (e) {
      console.warn('Audio error', e);
    }
  }

  toastMsg: string | null = null;
  toastType: 'info' | 'error' | 'success' = 'info';

  toast(msg: string, type: 'info' | 'error' | 'success' = 'info') {
    if (!this.alertsEnabled()) return;
    this.toastMsg = msg;
    this.toastType = type;
    this.playClickSound(); // Sound on alert
    setTimeout(() => this.toastMsg = null, 4000);
  }

  ngAfterViewInit() {
    this.initEnergyChart();
  }

  ngOnDestroy() {
    if (this.energyChart) this.energyChart.destroy();
    if (this.historyPollingInterval) clearInterval(this.historyPollingInterval);
    this.subs.unsubscribe();
  }

  historyPollingInterval: any;

  loadRecommendations() {
    this.subs.add(this.api.getRecommendations().subscribe(recs => {
      this.recommendations.set(recs);
    }));
  }

  toggleRec(rec: RecommendationDto, event: any) {
    const newState = event.target.checked;
    // Optimistic Update
    rec.isActive = newState;

    // Play sound on toggle
    if (newState) this.playClickSound();

    this.api.toggleRecommendation(rec.id, newState).subscribe({
      error: () => {
        // Revert on error
        rec.isActive = !newState;
        this.toast('Failed to update recommendation', 'error');
      }
    });

    if (rec.id === 'rec_blinds') {
      // Sync local state if exist
      this.curtainOpen.set(!newState);
    }
  }

  // Helper to format temperature
  formatTemp(celsius: number | undefined | null): string {
    if (celsius === undefined || celsius === null || isNaN(celsius)) {
      return 'N/A';
    }

    if (this.tempUnit() === 'F') {
      return Math.round((celsius * 9 / 5) + 32) + '°F';
    }
    return Math.round(celsius!) + '°C';
  }

  // Sensor stats per device (Temp, Humidity, etc.)
  deviceStats: Map<string, { min: number, avg: number, max: number, current: number }> = new Map();

  // Fetch sensor readings for a device (Temp or Humidity)
  async fetchDeviceStats(deviceName: string): Promise<void> {
    try {
      const response = await fetch(`http://localhost:5083/api/Readings/device/${encodeURIComponent(deviceName)}?hours=24`);
      if (!response.ok) return;

      // Use any type handling or loose interface since API might return camelCase or PascalCase
      // .NET Core default is camelCase
      const readings: Array<{ value: number, timestamp: string }> = await response.json();
      if (readings.length === 0) return;

      // Map using lowercase 'value'
      const values = readings.map(r => r.value);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
      const current = readings[readings.length - 1].value; // Latest reading

      this.deviceStats.set(deviceName, { min, avg, max, current });
    } catch (error) {
      console.error(`Failed to fetch stats for ${deviceName}:`, error);
    }
  }

  // Get stats for a device (with fallback to defaults)
  getDeviceStats(deviceName: string): { min: number, avg: number, max: number, current: number } | undefined {
    return this.deviceStats.get(deviceName);
  }

  // Get temperature stats for a device (wrapper)
  getTempStats(deviceName: string): { min: number, avg: number, max: number, current: number } {
    return this.getDeviceStats(deviceName) || { min: 18, avg: 21, max: 24, current: 21 };
  }

  // Get real room data from devices
  getRoomTemperature(roomName: string): string {
    const room = this.rooms().find(r => r.name === roomName);
    if (!room) return 'N/A';

    const roomDevicesList = this.devices().filter(d => d.subAccountId === room.id && this.isSensor(d));
    const tempSensor = roomDevicesList.find(d => d.sensorType === 'Heat' || d.name.toLowerCase().includes('temp'));

    if (!tempSensor) return 'N/A';

    const stats = this.getTempStats(tempSensor.name);
    return this.formatTemp(stats.current);
  }

  getRoomHumidity(roomName: string): string {
    const room = this.rooms().find(r => r.name === roomName);
    if (!room) return 'N/A';

    const roomDevicesList = this.devices().filter(d => d.subAccountId === room.id && this.isSensor(d));
    const humiditySensor = roomDevicesList.find(d => d.sensorType === 'Humidity' || d.name.toLowerCase().includes('humidity'));

    if (!humiditySensor) return 'N/A';

    const stats = this.getDeviceStats(humiditySensor.name);
    return stats ? Math.round(stats.current) + '%' : 'N/A';
  }

  hasAnyLightsOn(roomName: string): boolean {
    const room = this.rooms().find(r => r.name === roomName);
    if (!room) return false;

    const roomDevicesList = this.devices().filter(d => d.subAccountId === room.id && this.isActuator(d));
    const lights = roomDevicesList.filter(d => d.name.toLowerCase().includes('light'));
    return lights.some(light => light.isActive);
  }

  hasAnyDoorsLocked(roomName: string): boolean {
    const room = this.rooms().find(r => r.name === roomName);
    if (!room) return false;

    const roomDevicesList = this.devices().filter(d => d.subAccountId === room.id && this.isActuator(d));
    const doors = roomDevicesList.filter(d => d.name.toLowerCase().includes('door'));
    // If no doors, return false (unlocked)
    if (doors.length === 0) return false;
    // Return true if ALL doors are locked (not active = locked)
    return doors.every(door => !door.isActive);
  }

  // Helper to format sensor values (converts temperature if needed)
  formatSensorValue(value: number | null): string {
    if (value === null) return 'N/A';

    // If showing temperature data and user prefers Fahrenheit, convert it
    if (this.selectedHistorySensor().includes('Temperature') && this.tempUnit() === 'F') {
      return Math.round((value * 9 / 5) + 32).toString();
    }

    return value.toFixed(1);
  }

  getWeatherData() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=39.9334&longitude=32.8597&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto';
    this.http.get(url).subscribe((data: any) => {
      // Current
      const currentCode = data.current.weather_code;
      this.currentWeather.set({
        temp: Math.round(data.current.temperature_2m),
        icon: this.getWeatherIcon(currentCode),
        desc: this.getWeatherDesc(currentCode)
      });

      // Daily
      this.weather7Days.set(data.daily.time.map((t: string, i: number) => {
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
      }).slice(0, 7));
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

  rooms = signal<RoomVM[]>([{
    id: '1', name: 'Garage', subtitle: 'Vehicle & Door Control', imageUrl: 'assets/foto/garage-new.jpg',
    temp: 18, humidity: 40, motion: false, smoke: false, leak: false, lights: true, curtainOpen: false, doorLocked: true
  },
  {
    id: '2', name: 'Corridor', subtitle: 'Daily Life', imageUrl: 'https://images.unsplash.com/photo-1616047006789-b7af5afb8c20?auto=format&fit=crop&w=600&q=80',
    temp: 23, humidity: 42, motion: false, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
  },
  {
    id: '6', name: 'Kitchen', subtitle: 'Dining & Security', imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80',
    temp: 25, humidity: 60, motion: false, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
  },
  {
    id: '4', name: 'Parent Bedroom', subtitle: 'Rest', imageUrl: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=600&q=80',
    temp: 21, humidity: 35, motion: false, smoke: false, leak: false, lights: false, curtainOpen: false, doorLocked: true
  },
  {
    id: '5', name: 'Kids Room', subtitle: 'Play & Sleep', imageUrl: 'https://images.unsplash.com/photo-1526657782461-9fe13402a841?auto=format&fit=crop&w=600&q=80',
    temp: 22, humidity: 45, motion: false, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: false
  },
  {
    id: '7', name: 'Bathroom', subtitle: 'Hygiene', imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80',
    temp: 24, humidity: 80, motion: false, smoke: false, leak: false, lights: false, curtainOpen: false, doorLocked: false
  },
  {
    id: '8', name: 'Hall', subtitle: 'Passage', imageUrl: 'https://images.unsplash.com/photo-1517817748493-49ec54a32465?auto=format&fit=crop&w=600&q=80',
    temp: 20, humidity: 30, motion: false, smoke: false, leak: false, lights: true, curtainOpen: true, doorLocked: true
  }
  ]);

  selectedRoom = signal<RoomVM | null>(null);
  devices = signal<Device[]>([]);
  roomDevices = signal<Device[]>([]);

  // Helper functions for device type checking (handles both string and number)
  isSensor(device: Device): boolean {
    return device.type === 0 || device.type === 'Sensor' || String(device.type).toLowerCase() === 'sensor';
  }

  isActuator(device: Device): boolean {
    return device.type === 1 || device.type === 'Actuator' || String(device.type).toLowerCase() === 'actuator';
  }

  // Charts
  @ViewChild('energyChartCanvas') energyChartCanvas?: ElementRef<HTMLCanvasElement>;
  energyChart?: Chart;

  // Sensor States (Defaults or Active Room Proxies)
  lightTargetLux = signal(500);
  lightPercent = signal(50);
  lightPercentProxy = signal(50);
  tempTarget = signal(22);
  tempPercent = signal(50);
  minTempProxy = signal(15);
  maxTempProxy = signal(30);
  curtainOpen = signal(true);
  curtainTargetPos = signal(100);
  waterLeak = signal(false);
  smokeAlert = signal(false);
  motionAlert = signal(false);

  // Mute controls for sensors
  waterMuted = signal(false);
  smokeMuted = signal(false);
  motionMuted = signal(false);



  // Light sensor value
  lightSensorLux = signal(500);

  // Light brightness control (0-100%)
  lightBrightness = signal(75);
  draggingBrightness = signal(false);

  draggingLight = signal(false);
  draggingTemp = signal(false);
  draggingLightSensor = signal(false);



  // Analytics
  chartFilter = signal('24h');
  @ViewChild('sensorHistoryChart') sensorHistoryCanvas?: ElementRef<HTMLCanvasElement>;
  historyChart?: Chart;

  alarmHistory = signal([{ time: '10:42 AM', room: 'Kitchen', type: 'Crit', alert: 'Smoke', status: 'Resolved' },
  { time: '09:15 AM', room: 'Kids Room', type: 'Warn', alert: 'Motion', status: 'Ack' },
  { time: 'Yesterday', room: 'Garage', type: 'Warn', alert: 'Door Unlocked', status: 'Fixed' },
  { time: 'Yesterday', room: 'Bathroom', type: 'Crit', alert: 'Water Leak', status: 'Resolved' },
  { time: 'Mon', room: 'Parent Bedroom', type: 'Info', alert: 'Temp > 26', status: 'Auto' },
  ]);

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
    return `http://localhost:5083${url}`;
  }

  selectRoom(r: RoomVM) {
    this.selectedRoom.set(r);
    this.roomDevices.set(this.devices().filter(d => d.subAccountId === r.id));

    // Fetch stats for any sensors in this room
    this.roomDevices().forEach(device => {
      if (this.isSensor(device) && (
        device.sensorType === 'Heat' ||
        device.sensorType === 'Humidity' ||
        device.name.toLowerCase().includes('temp') ||
        device.name.toLowerCase().includes('humidity')
      )) {
        this.fetchDeviceStats(device.name);
      }
    });

    // Sync global vars to this room's state
    this.lightPercent.set(r.lights ? 80 : 0);
    this.curtainOpen.set(r.curtainOpen);
    this.curtainTargetPos.set(r.curtainOpen ? 100 : 0);
    this.tempTarget.set(r.temp);
    this.waterLeak.set(r.leak);
    this.smokeAlert.set(r.smoke);
    this.motionAlert.set(r.motion);
  }

  clearSelection() {
    this.selectedRoom.set(null);
    this.generateNotifications(); // Update list on exit
    setTimeout(() => this.initEnergyChart(), 50);
  }

  // Helper methods for organized device layout
  getLights(): Device[] {
    return this.roomDevices()
      .filter(d => this.isActuator(d) && d.name.toLowerCase().includes('light'))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getDoors(): Device[] {
    return this.roomDevices().filter(d => this.isActuator(d) && d.name.toLowerCase().includes('door'));
  }

  getWindowCurtainGroups(): Array<{ windowLeft?: Device, windowRight?: Device, curtain?: Device }> {
    const groups: Array<{ windowLeft?: Device, windowRight?: Device, curtain?: Device }> = [];

    // Extract window numbers
    const windows = this.roomDevices().filter(d => this.isActuator(d) && d.name.toLowerCase().includes('window'));
    const curtains = this.roomDevices().filter(d => this.isActuator(d) && d.name.toLowerCase().includes('curtain'));

    // Group by window number (Window 1, Window 2, etc.)
    const windowNumbers = new Set<number>();
    windows.forEach(w => {
      const match = w.name.match(/window\s*(\d+)/i);
      if (match) windowNumbers.add(parseInt(match[1]));
    });

    // Create groups
    Array.from(windowNumbers).sort().forEach(num => {
      const group: { windowLeft?: Device, windowRight?: Device, curtain?: Device } = {};

      group.windowLeft = windows.find(w =>
        w.name.toLowerCase().includes(`window ${num}`) && w.name.toLowerCase().includes('left')
      ) || windows.find(w =>
        w.name.toLowerCase().includes(`window${num}`) && w.name.toLowerCase().includes('left')
      );

      group.windowRight = windows.find(w =>
        w.name.toLowerCase().includes(`window ${num}`) && w.name.toLowerCase().includes('right')
      ) || windows.find(w =>
        w.name.toLowerCase().includes(`window${num}`) && w.name.toLowerCase().includes('right')
      );

      group.curtain = curtains.find(c =>
        c.name.toLowerCase().includes(`curtain ${num}`) || c.name.toLowerCase().includes(`curtain${num}`)
      );

      groups.push(group);
    });

    return groups;
  }

  // ... reloadAll ...




  // ... (rest of OnInit) ...

  get anyRoomHasSmoke(): boolean {
    return this.rooms().some(r => r.smoke);
  }

  get anyRoomHasLeak(): boolean {
    return this.rooms().some(r => r.leak);
  }

  get anyRoomHasMotion(): boolean {
    return this.rooms().some(r => r.motion);
  }

  dismissAllSmoke() {
    this.rooms().forEach(r => {
      if (r.smoke) {
        r.smoke = false;
        this.api.removeClientNotification('client-smk-' + r.id);
      }
    });
    if (this.selectedRoom()) this.smokeAlert.set(false);
  }

  dismissAllLeak() {
    this.rooms().forEach(r => {
      if (r.leak) {
        r.leak = false;
        this.api.removeClientNotification('client-leak-' + r.id);
      }
    });
    if (this.selectedRoom()) this.waterLeak.set(false);
  }

  dismissAllMotion() {
    this.rooms().forEach(r => {
      if (r.motion) {
        r.motion = false;
        this.api.removeClientNotification('client-mot-' + r.id);
      }
    });
    if (this.selectedRoom()) this.motionAlert.set(false);
  }

  generateNotifications() {
    this.rooms().forEach(r => {
      if (r.motion) {
        this.api.addClientNotification({
          id: 'client-mot-' + r.id,
          title: 'Motion Detected',
          message: `Movement detected in ${r.name}`,
          time: 'Now',
          type: 'warning'
        });
      }
      if (r.smoke) {
        this.api.addClientNotification({
          id: 'client-smk-' + r.id,
          title: 'Smoke Alert',
          message: `Smoke detected in ${r.name}!`,
          time: 'Critical',
          type: 'alert'
        });
      }
      if (r.leak) {
        this.api.addClientNotification({
          id: 'client-leak-' + r.id,
          title: 'Water Leak',
          message: `Leak detected in ${r.name}`,
          time: 'Now',
          type: 'alert'
        });
      }
      if (r.temp > 28) {
        this.api.addClientNotification({
          id: 'client-tmp-' + r.id,
          title: 'High Temp',
          message: `${r.name} reached ${r.temp}°C`,
          time: 'Now',
          type: 'info'
        });
      }
    });

    // We no longer overwrite 'this.notifications' locally because Navbar handles it via service.
    // But if we want to show them in 'notif-widget' ON HOME PAGE too, we should subscribe to service.
    // Quick fix: Home still has a local 'notifications' array for the widget?
    // Let's update local array from service so the widget works too.
    this.api.getNotifications().subscribe(n => this.notifications.set(n));
  }

  // Allow toggling sensors in Room Detail to update the state
  toggleSmoke() {
    if (this.selectedRoom()) {
      this.selectedRoom()!.smoke = !this.selectedRoom()!.smoke;
      this.smokeAlert.set(this.selectedRoom()!.smoke);
      if (this.selectedRoom()!.smoke) {
        this.toast('⚠️ SMS & Email sent: Smoke detected!', 'error');
      } else {
        this.api.removeClientNotification('client-smk-' + this.selectedRoom()!.id);
      }
      this.generateNotifications();
    }
  }

  toggleSecurity() {
    this.securityArmed.update(v => !v);
    if (this.securityArmed()) {
      this.toast('🔒 Security System ARMED', 'success');
      // Armed logic: if any room has motion/smoke, notify immediately
      if (this.anyRoomHasMotion || this.anyRoomHasSmoke) {
        this.generateNotifications();
      }
    } else {
      this.toast('🔓 Security System DISARMED', 'info');
    }
    // TODO: Implement toggleSecurity in DashboardApiService
  }

  toggleLeak() {
    if (this.selectedRoom()) {
      this.selectedRoom()!.leak = !this.selectedRoom()!.leak;
      this.waterLeak.set(this.selectedRoom()!.leak);
      if (this.selectedRoom()!.leak) {
        this.toast('⚠️ SMS & Email sent: Water Leak detected!', 'error');
      } else {
        this.api.removeClientNotification('client-leak-' + this.selectedRoom()!.id);
      }
      this.generateNotifications();
    }
  }

  // Also update these for existing methods called from template
  toggleSmokeAlert() { this.toggleSmoke(); }
  toggleWaterLeak() { this.toggleLeak(); }
  toggleMotion() {
    if (this.selectedRoom()) {
      this.selectedRoom()!.motion = !this.selectedRoom()!.motion;
      this.motionAlert.set(this.selectedRoom()!.motion);
      if (this.selectedRoom()!.motion) {
        this.toast('🏃 Motion detected in ' + this.selectedRoom()!.name, 'info');
      } else {
        this.api.removeClientNotification('client-mot-' + this.selectedRoom()!.id);
      }
      this.generateNotifications();
    }
  }

  // --- RESTORED HELPERS ---
  toggleLight() { this.lightPercent.set(this.lightPercent() > 0 ? 0 : 100); this.lightPercentProxy.set(this.lightPercent()); }
  toggleCurtainWithBackend() { this.curtainOpen.update(v => !v); this.curtainTargetPos.set(this.curtainOpen() ? 100 : 0); }

  toggleDevice(device: Device) {
    const isWindow = device.name.toLowerCase().startsWith('window');
    const newStatus = !device.isActive;

    if (isWindow && newStatus) {
      // Mutual exclusion: if opening Left, close Right; if opening Right, close Left
      const name = device.name;
      let partnerName = '';
      if (name.includes(' - Left')) partnerName = name.replace(' - Left', ' - Right');
      else if (name.includes(' - Right')) partnerName = name.replace(' - Right', ' - Left');

      if (partnerName) {
        const partner = this.roomDevices().find(d => d.name === partnerName);
        if (partner && partner.isActive) {
          partner.isActive = false; // Optimistic update
          this.deviceService.controlDevice(partner.id, 'toggle').subscribe({
            next: () => console.log(`Auto-closed partner window: ${partnerName}`),
            error: (err) => console.error(`Failed to auto-close partner window: ${partnerName}`, err)
          });
        }
      }
    }

    device.isActive = newStatus; // Optimistic update

    this.deviceService.controlDevice(device.id, 'toggle').subscribe({
      next: () => {
        this.toast(`${device.name} updated`, 'success');
        // Reload all devices to sync state everywhere (including 3D model)
        this.loadDevices();
      },
      error: () => {
        device.isActive = !newStatus; // Revert
        this.toast(`Failed to update ${device.name}`, 'error');
      }
    });
  }

  toggleLights() {
    if (this.selectedRoom()) {
      const room = this.selectedRoom()!;
      room.lights = !room.lights;
      this.lightPercent.set(room.lights ? 80 : 0);

      const light = this.getLights().find(d => true);
      if (light) {
        this.deviceService.controlDevice(light.id, 'toggle').subscribe();
      }
    }
  }

  muteWater() { this.waterMuted.update(v => !v); }
  muteSmoke() { this.smokeMuted.update(v => !v); }
  muteMotion() { this.motionMuted.update(v => !v); }

  getMotionVideoSource(): string {
    return 'assets/motion-male.mp4';
  }

  reloadAll() {
    this.loading.set(true);
    setTimeout(() => this.loading.set(false), 500);
  }

  toggleOven() {
    this.ovenActive.update(v => !v);
    if (this.ovenActive()) this.playClickSound();
  }
  toggleEV() {
    this.evCharging.update(v => !v);
    if (this.evCharging()) this.playClickSound();
  }
  toggleGoodMode() {
    this.goodMode.update(v => !v);
    if (this.goodMode()) {
      this.cinemaMode.set(false);
      this.moodLighting.set(true);
      this.playClickSound();
    }
  }

  toggleCinemaMode() {
    this.cinemaMode.update(v => !v);
    if (this.cinemaMode()) {
      this.goodMode.set(false);
      this.moodLighting.set(true);
      this.playClickSound();
    }
  }

  toggleMoodLighting() {
    this.moodLighting.update(v => !v);
    if (this.moodLighting()) this.playClickSound();
  }

  toggleLightSlider() {
    this.lightPercent.update(v => v === 0 ? 80 : 0);
  }

  triggerScene(mode: string) {
    if (mode === 'Good') {
      this.goodMode.update(v => !v);
      this.cinemaMode.set(false);
      this.moodLighting.set(false);
    }
    if (mode === 'Cinema') {
      this.cinemaMode.update(v => !v);
      this.goodMode.set(false);
      this.moodLighting.set(false);
    }
    if (mode === 'Mood') {
      this.moodLighting.update(v => !v);
      this.goodMode.set(false);
      this.cinemaMode.set(false);

      // Simulate mood effect
      if (this.moodLighting()) {
        this.lightPercent.set(30); // Dim lights
        this.curtainOpen.set(false); // Close curtains
      } else {
        this.lightPercent.set(80); // Restore lights
        this.curtainOpen.set(true); // Open curtains
      }
      this.curtainTargetPos.set(this.curtainOpen() ? 100 : 0);
      this.lightPercentProxy.set(this.lightPercent());
    }

    // Redirect to Scenes page if activated
    if (this.goodMode() || this.cinemaMode() || this.moodLighting()) {
      setTimeout(() => this.router.navigate(['/scenes']), 300); // Small delay for visual feedback
    }
  }

  handleTempChange(val: number) {
    this.tempTarget.set(val);
    if (this.selectedRoom()) {
      this.selectedRoom()!.temp = val;
    }
  }

  handleCurtainChange(val: number) {
    this.curtainTargetPos.set(val);
    this.curtainOpen.set(val > 0);
  }

  initEnergyChart() {
    if (!this.energyChartCanvas || this.selectedRoom()) return;
    const ctx = this.energyChartCanvas.nativeElement.getContext('2d');
    if (!ctx) return;

    if (this.energyChart) this.energyChart.destroy();

    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, '#3b82f6');
    gradient.addColorStop(1, '#8b5cf6');

    this.energyChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Used', 'Remaining'],
        datasets: [{
          data: [45, 55],
          backgroundColor: [gradient, 'rgba(203, 213, 225, 0.3)'], // Visible gray for track
          borderWidth: 0,
          borderRadius: 20,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '80%',
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        },
        animation: { animateScale: true, animateRotate: true },
        layout: { padding: 10 }
      }
    });

    // Also init history chart
    setTimeout(() => this.initHistoryChart(), 100);
  }

  setFilter(f: string) {
    this.chartFilter.set(f);
    // Simulate data update
    this.initHistoryChart();
  }

  initHistoryChart() {
    if (!this.sensorHistoryCanvas) return;
    const ctx = this.sensorHistoryCanvas.nativeElement.getContext('2d');
    if (!ctx) return;

    if (this.historyChart) this.historyChart.destroy();

    // Mock Data based on filter
    let labels = [];
    let data1 = [];
    let points = this.chartFilter() === '12h' ? 12 : (this.chartFilter() === '24h' ? 24 : 48);

    for (let i = 0; i < points; i++) {
      labels.push(i + 'h');
      // NO RANDOM DATA: Use 0 or existing history if mapped
      data1.push(0);
    }

    this.historyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Avg Temp (Â°C)',
          data: data1,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { display: false },
          y: { display: false } // Minimalist
        }
      }
    });
  }

  toggleNotif(id: string) {
    this.expandedNotifId.set(this.expandedNotifId() === id ? null : id);
  }

  getNotifById(id: string) {
    return this.notifications().find(n => n.id === id);
  }

  openVoiceModal() {
    this.showVoiceModal.set(true);
    this.isListening.set(true);
    if (this.soundEnabled()) this.playClickSound();
  }

  closeVoiceModal() {
    this.showVoiceModal.set(false);
    this.isListening.set(false);
  }
  toggleExpandedNotif(id: string) {
    this.expandedNotifId.update(currentId => currentId === id ? null : id);
  }

  onSensorClick(sensor: string) {
    this.selectedHistorySensor.set(sensor);
    this.fetchSensorHistory(this.selectedHistorySensor());
  }

  selectTimeRange(range: string) {
    this.selectedTimeRange.set(range);
    if (this.selectedHistorySensor()) {
      this.fetchSensorHistory(this.selectedHistorySensor());
    }
  }

  // --- VOICE CONTROL ---
  startVoiceControl() {
    console.log('ğŸ¤ Mikrofon tÄ±klandÄ±');

    // EÄŸer zaten dinliyorsa durdur
    if (this.isListening()) {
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
    this.isListening.set(true);
    this.showVoiceModal.set(true);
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
    this.isListening.set(false);
    this.showVoiceModal.set(false);
    console.log('â¹ï¸ Dinleme durduruldu');
  }

  private processVoiceCommand(command: string) {
    console.log('ğŸ” Komut iÅŸleniyor:', command);

    // Oda eÅŸleÅŸtirmeleri
    const roomMap = [{ words: ['salon'], room: { id: '3', name: 'Salon' } },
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
          const room = this.rooms().find(r => r.id === mapping.room.id);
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


  // Save brightness to backend with debounce
  private brightnessTimeout: any;
  saveBrightnessToBackend() {
    if (this.brightnessTimeout) clearTimeout(this.brightnessTimeout);
    this.brightnessTimeout = setTimeout(() => {
      // API call to save brightness
      if (this.selectedRoom()) {
        this.http.put(`/api/rooms/${this.selectedRoom()!.id}/brightness`, { brightness: this.lightBrightness() })
          .subscribe({
            next: () => console.log('Brightness saved:', this.lightBrightness()),
            error: (err) => console.error('Failed to save brightness:', err)
          });
      }
    }, 500); // Wait 500ms after user stops dragging
  }

  // Drag
  startTempDrag(e: any) { this.draggingTemp.set(true); }
  // Drag center
  brightnessCenter = { x: 0, y: 0 };

  startLightDrag(e: any) { this.draggingLight.set(true); }
  startLightSensorDrag(e: any) { this.draggingLightSensor.set(true); }
  startBrightnessDrag(e: any, device: Device) {
    this.draggingBrightness.set(true);
    this.activeDraggingDevice = device;
    e.preventDefault(); // Prevent text selection/scroll
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    this.brightnessCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  @HostListener('window:mouseup') @HostListener('window:touchend')
  stopDrag() { this.draggingTemp.set(false); this.draggingLight.set(false); this.draggingLightSensor.set(false); this.draggingBrightness.set(false); }

  @HostListener('window:mousemove', ['$event']) @HostListener('window:touchmove', ['$event'])
  onMove(e: any) {
    if (this.draggingTemp()) {
      this.tempPercent.set(Math.min(100, Math.max(0, this.tempPercent() + (e.movementX || 0) * 0.5)));
      this.tempTarget.set(Math.round(15 + (this.tempPercent() / 100) * 15));
    }
    if (this.draggingLight()) {
      this.lightPercent.set(Math.min(100, Math.max(0, this.lightPercent() + (e.movementX || 0) * 0.5)));
      this.lightPercentProxy.set(this.lightPercent());
      this.lightTargetLux.set(Math.round(this.lightPercent() * 10));
    }
    if (this.draggingLightSensor()) {
      this.lightSensorLux.set(Math.min(1000, Math.max(0, this.lightSensorLux() + (e.movementX || 0) * 2)));
    }
    if (this.draggingBrightness()) {
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);

      const deltaX = clientX - this.brightnessCenter.x;
      const deltaY = clientY - this.brightnessCenter.y;

      // Calculate angle in degrees (0 = 3 o'clock, 90 = 6 o'clock)
      let angleDeg = Math.atan2(deltaY, deltaX) * (180 / Math.PI);

      // Rotate so 0 is at 12 o'clock (-90 deg in atan2)
      // atan2:Right=0, Down=90, Left=180, Up=-90
      // We want Up=0
      angleDeg += 90;

      // Normalize to 0-360
      if (angleDeg < 0) angleDeg += 360;

      // Map 0-360 to 0-100
      const newBrightness = Math.round((angleDeg / 360) * 100);

      // If we have an active device, we could set its specific brightness here
      // But for now we use global lightBrightness for visual sync
      this.lightBrightness.set(newBrightness);

      this.saveBrightnessToBackend(); // Save to backend with debounce
    }
  }

  activeDraggingDevice: Device | null = null;

  // Calculate thumb position for circular slider
  getBrightnessThumbX(device?: Device): number {
    // We use global lightBrightness for UI consistency across all light cards for now
    // or we could use device.brightness if added
    const brightness = device && device.isActive ? 75 : (device ? 0 : this.lightBrightness());
    const angleRad = (brightness / 100) * 2 * Math.PI - (Math.PI / 2);
    return 50 + 45 * Math.cos(angleRad);
  }

  getBrightnessThumbY(device?: Device): number {
    const brightness = device && device.isActive ? 75 : (device ? 0 : this.lightBrightness());
    const angleRad = (brightness / 100) * 2 * Math.PI - (Math.PI / 2);
    return 50 + 45 * Math.sin(angleRad);
  }

  // --- SENSOR ANALYTICS LOGIC ---

  fetchSensorHistory(sensorType: string, timeRange?: string) {
    this.selectedHistorySensor.set(sensorType);
    if (timeRange) this.selectedTimeRange.set(timeRange);

    const unitMap: Record<string, string[]> = {
      'Temperature': ['°C'],
      'Humidity': ['%'],
      'Light': ['lx'],
      'Motion': ['bool']
    };

    const targetUnits = unitMap[sensorType] || [];

    const minutesMap: Record<string, number> = {
      '10m': 10,
      '1h': 60,
      '6h': 360,
      '12h': 720,
      '24h': 1440,
      '1w': 10080
    };
    const minutes = minutesMap[this.selectedTimeRange()] || 1440;

    console.log(`\n=== FETCHING DATA ===`);
    console.log(`Sensor: ${sensorType}, Range: ${this.selectedTimeRange()} (${minutes} min)`);
    console.log(`Current time: ${new Date().toISOString()}`);

    this.http.get<any[]>(`http://localhost:5083/api/readings?minutes=${minutes}`).subscribe({
      next: (data) => {
        console.log(`API returned ${data.length} readings`);

        let filtered = data;
        if (targetUnits.length > 0) {
          filtered = data.filter(d => targetUnits.includes(d.unit));
        }

        console.log(`After unit filter: ${filtered.length} readings`);

        this.historyData.set(filtered.sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()));

        // Aggressive downsampling for smooth performance - target ~100-200 points
        const targetPoints = 150;

        if (this.historyData().length > targetPoints) {
          const samplingRate = Math.ceil(this.historyData().length / targetPoints);
          const downsampled = [];
          for (let i = 0; i < this.historyData().length; i += samplingRate) {
            downsampled.push(this.historyData()[i]);
          }
          // Always include the last point to preserve time range
          if (downsampled[downsampled.length - 1] !== this.historyData()[this.historyData().length - 1]) {
            downsampled.push(this.historyData()[this.historyData().length - 1]);
          }
          console.log(`Downsampled from ${this.historyData().length} to ${downsampled.length} points (every ${samplingRate}th point)`);
          this.historyData.set(downsampled);
        }

        if (this.historyData().length > 0) {
          console.log(`FIRST: ${this.historyData()[0].timestamp}`);
          console.log(`LAST: ${this.historyData()[this.historyData().length - 1].timestamp}`);
        } else {
          console.warn('NO DATA after filtering!');
        }

        const vals = this.historyData().map((d: any) => d.value);
        if (vals.length) {
          this.minVal.set(Math.min(...vals));
          this.maxVal.set(Math.max(...vals));
          this.avgVal.set(vals.reduce((a: number, b: number) => a + b, 0) / vals.length);
        } else {
          this.minVal.set(null);
          this.maxVal.set(null);
          this.avgVal.set(null);
        }

        // Force complete UI refresh and recalculate paths
        this.historyData.set([...this.historyData()]);
        this._cachedHistoryPath = this.calculateHistoryPath();
        this._cachedHistoryGradientPath = this.calculateHistoryGradientPath();
        this.chartUpdateKey.update(k => k + 1); // Increment to force re-render
        // DetectChanges removed - using Signals/OnPush

        console.log(`=== DONE ===\n`);
      },
      error: (err) => console.error('API ERROR:', err)
    });
  }

  get historyPath(): string {
    return this._cachedHistoryPath;
  }

  private calculateHistoryPath(): string {
    if (!this.historyData() || this.historyData().length < 2) return '';

    const width = 800;
    const height = 180;

    const values = this.historyData().map((d: any) => d.value);
    let min = Math.min(...values);
    let max = Math.max(...values);

    const range = max - min || 1;
    min -= range * 0.1;
    max += range * 0.1;

    const points = this.historyData().map((d: any, i: number) => {
      const x = (i / Math.max(1, this.historyData().length - 1)) * width;
      const normalizedY = (d.value - min) / (max - min);
      const y = height - (normalizedY * height);
      return `${x},${y}`;
    });

    if (points.length === 0) return '';

    const path = `M${points[0]} L${points.slice(1).join(' L')}`;
    console.log(`Generated path with ${points.length} points`);
    return path;
  }

  get historyGradientPath(): string {
    return this._cachedHistoryGradientPath;
  }

  private calculateHistoryGradientPath(): string {
    const linePath = this._cachedHistoryPath;
    if (!linePath) return '';

    // Extract points from the line path and create a filled area
    const width = 800;
    const height = 180;
    return `${linePath} L${width},${height} L0,${height} Z`;
  }

  getHistoryLabel(i: number): string {
    if (!this.historyData().length) return '';

    const dataIndex = Math.floor((this.historyData().length - 1) * i / 4);
    const dataPoint = this.historyData()[dataIndex];

    if (!dataPoint) return '';

    const time = new Date(dataPoint.timestamp);

    // For longer time ranges, show date + time
    if (this.selectedTimeRange() === '1w' || this.selectedTimeRange() === '24h') {
      const month = (time.getMonth() + 1).toString().padStart(2, '0');
      const day = time.getDate().toString().padStart(2, '0');
      const hours = time.getHours().toString().padStart(2, '0');
      const mins = time.getMinutes().toString().padStart(2, '0');
      return `${month}/${day} ${hours}:${mins}`;
    }

    // For shorter ranges, show time only
    const label = time.getHours().toString().padStart(2, '0') + ':' +
      time.getMinutes().toString().padStart(2, '0') + ':' +
      time.getSeconds().toString().padStart(2, '0');
    return label;
  }

  get yAxisLabels(): (number | string)[] {
    if (this.minVal() === null || this.maxVal() === null) return [];

    let min = this.minVal()!;
    let max = this.maxVal()!;

    // Convert to Fahrenheit if showing temperature and user prefers F
    if (this.selectedHistorySensor().includes('Temperature') && this.tempUnit() === 'F') {
      min = (min * 9 / 5) + 32;
      max = (max * 9 / 5) + 32;
    }

    const range = max - min;
    return [
      Math.round(min),
      Math.round(min + range * 0.25),
      Math.round(min + range * 0.5),
      Math.round(max)
    ];
  }

  // Initial Fetch - Load Temperature data on startup and ensure it persists
  initAnalytics() {
    // Set default sensor if none selected
    if (!this.selectedHistorySensor()) {
      this.selectedHistorySensor.set('Temperature');
    }
    // Fetch data immediately
    this.fetchSensorHistory(this.selectedHistorySensor());
  }

}
