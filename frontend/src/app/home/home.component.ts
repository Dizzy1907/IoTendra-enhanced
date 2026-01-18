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
import { Router } from '@angular/router';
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
import { SignalRService } from '../services/signalr.service';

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
  imports: [CommonModule, FormsModule, HttpClientModule],
  providers: [DatePipe],
  template: `
    <div class="cyber-shell" [attr.data-theme]="theme$ | async" [class.child-theme]="isChildUser" [ngClass]="{'child-theme': isChildUser}">
      <div class="bg-layer"></div>
      <div class="glass-overlay"></div>
      
      <!-- SHARED NAVBAR REMOVED -->
      <!-- MAIN LAYOUT-FULL WIDTH -->
      <div class="main-dashboard">
      
          
          <!-- TOP ROW:Quick Actions + Smart Recs + Energy Chart + Notifications -->
          <div class="top-widgets-row">
              <!-- Stack Container for Weather & Support -->
              <div class="weather-support-stack" style="display:flex; flex-direction:column; gap:16px;">
                  
                  <!-- Premium Weather Widget (Compact Height, Wide) -->
                  <div class="widget-card premium-weather-card compact">
                      <!-- Compact Header -->
                      <div class="weather-header compact-header">
                          <div class="loc-badge"><span class="loc-icon">📍</span> Ankara</div>
                          <div class="current-main compact-main">
                              <span class="main-icon">{{currentWeather()?.icon || '☀️'}}</span>
                              <div class="main-temp">
                                 <span class="val">{{formatTemp(currentWeather()?.temp || 0)}}</span>
                              </div>
                          </div>
                      </div>

                      <!-- Compact Scroll -->
                      <div class="weather-scroll compact-scroll">
                          <div class="day-card compact-day" *ngFor="let d of weather7Days(); let i = index" [class.today]="i===0">
                              <span class="d-name">{{d.day}}</span>
                              <span class="d-icon">{{d.icon}}</span>
                              <span class="d-range">{{formatTemp(d.max)}}/{{formatTemp(d.min)}}</span>
                          </div>
                      </div>
                  </div>

                  <!-- Explicit Unique Support Button -->
                  <button class="premium-support-btn" (click)="openSupport()">
                      <div class="support-glow"></div>
                      <div class="support-content">
                          <div class="support-icon-box">
                              <svg viewBox="0 0 24 24" class="sup-svg"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                          </div>
                          <div class="support-text">
                              <span class="sup-title">SUPPORT CENTER</span>
                              <span class="sup-subtitle">24/7 Live Assistance</span>
                          </div>
                          <div class="support-action">
                              <svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                          </div>
                      </div>
                  </button>

              </div>

              <!-- Sensor History & Alarms (High Visibility Glass) -->
              <div class="sensor-analytics-inline widget-card" style="border-radius:24px; padding:28px;">
                 <div class="sa-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
                     <h4 style="margin:0;">Sensor History & Alarms</h4>
                     <div class="sa-sensor-selector" style="display:flex; gap:10px; flex-wrap:wrap;">
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Temperature')" (click)="fetchSensorHistory('Temperature')">Temp</button>
                         <button class="filter-btn" [class.active]="selectedHistorySensor().includes('Humidity')" (click)="fetchSensorHistory('Humidity')">Humidity</button>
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
                 <div *ngIf="!historyData() || historyData().length === 0" style="text-align:center; padding:40px 20px; color:var(--mut);">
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

        <!-- 🚨 SignalR Real-Time Rule Alarm Toast -->
        <div class="alarm-toast rule-alert" *ngIf="signalRService.latestAlarm()">
           <div class="toast-icon">
              <svg viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2zM12 16v2h-2v-2h2zm0-6v4H10v-4h2z"/></svg>
           </div>
           <div class="toast-content">
              <div class="toast-title">🔥 {{ signalRService.latestAlarm()?.ruleName }}</div>
              <div class="toast-desc">{{ signalRService.latestAlarm()?.message }}</div>
           </div>
           <div class="toast-actions">
              <button class="toast-btn" (click)="signalRService.clearAlarms()">DISMISS</button>
           </div>
        </div>
      </div>

          <!-- ROOM CONTROLS SECTION -->
          <div class="rooms-section">
              <div class="section-header">
                  <h3>My Rooms</h3>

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

  <!-- 🏠 ROOM DETAILS MODAL -->
  <div class="view-detail-overlay" *ngIf="selectedRoom()" (click)="clearSelection()">
    <div class="room-detail-modal" (click)="$event.stopPropagation()">
      
      <!-- Modal Header -->
      <div class="rd-header">
        <div class="rd-title">
          <h2>{{ selectedRoom()?.name }}</h2>
          <p>{{ roomDevices().length }} Active Units • Intelligent Control</p>
        </div>
        <button class="rd-close" (click)="clearSelection()" title="Close">
          <i class="fas fa-times"></i>
        </button>
      </div>

      <!-- Modal Content -->
      <div class="rd-content">
        
        <!-- Unified Item Visualization Grid (Sensors & Actuators) -->
        <div class="sensor-visualization-grid">
          <ng-container *ngFor="let type of getGroupedTypes()">
            <div class="sensor-viz-card glass-panel" [class.alert-state]="getSelectedItem(type)?.isActive" [attr.data-type]="type">
              
              <!-- Card Header -->
              <div class="sv-header">
                <span class="sv-type-label">{{type}}</span>
                
                <!-- Multi-item Selector (for non-Window types) -->
                <div class="sv-selector" *ngIf="groupedItems()[type].length > 1 && type !== 'Window'">
                  <button *ngFor="let item of groupedItems()[type]" 
                          (click)="selectSensorForType(type, item.id)"
                          [class.active]="selectedSensorIds()[type] === item.id"
                          class="sv-select-pill">
                    {{ item.name.split(' ').pop() }}
                  </button>
                </div>
                
                <!-- Window Selector: Number + Left/Right -->
                <div class="sv-selector" *ngIf="type === 'Window' && groupedItems()[type].length >= 2">
                  <!-- Window Numbers -->
                  <button *ngFor="let num of getWindowNumbers(type)" 
                          (click)="selectWindowNumber(type, num)"
                          [class.active]="selectedWindowNum()[type] === num"
                          class="sv-select-pill">
                    {{num}}
                  </button>
                  <!-- Left/Right -->
                  <button (click)="selectWindowSideInCard(type, 'Left')"
                          [class.active]="isWindowSideSelected(type, 'Left')"
                          class="sv-select-pill">
                    Left
                  </button>
                  <button (click)="selectWindowSideInCard(type, 'Right')"
                          [class.active]="isWindowSideSelected(type, 'Right')"
                          class="sv-select-pill">
                    Right
                  </button>
                </div>
                
                <div class="sv-status-orb" [class.active]="getSelectedItem(type)?.isActive"></div>
              </div>

              <!-- Card Body: Animation Stage -->
              <div class="sv-body">
                <div class="sv-stage" [ngSwitch]="type">
                  
                  <!-- PREMIUM TEMPERATURE SMART DIAL -->
                  <div *ngSwitchCase="'Temperature'" class="viz-thermostat-premium">
                    <div class="thermo-dial">
                      <svg viewBox="0 0 200 200" class="thermo-svg">
                        <defs>
                          <linearGradient id="thermalRing" x1="0%" y1="100%" x2="100%" y2="0%">
                            <stop offset="0%" stop-color="#3b82f6" /> <!-- Cool Blue -->
                            <stop offset="50%" stop-color="#f59e0b" /> <!-- Warm Orange -->
                            <stop offset="100%" stop-color="#ef4444" /> <!-- Hot Red -->
                          </linearGradient>
                          <filter id="dialGlow">
                             <feGaussianBlur stdDeviation="4" result="blur" />
                             <feComposite in="SourceGraphic" in2="blur" operator="over" />
                          </filter>
                        </defs>
                        <!-- Background Circle -->
                        <circle cx="100" cy="100" r="85" class="dial-bg" />
                        <!-- Thermal Progress Ring (Dynamic) -->
                        <circle cx="100" cy="100" r="85" class="dial-ring" 
                                [style.stroke-dashoffset]="267 - (267 * (getTempStats(getSelectedItem(type)?.name || '').current / 50))" />
                        <!-- Glass Content -->
                        <circle cx="100" cy="100" r="70" class="dial-glass" />
                      </svg>
                      <div class="thermo-content">
                        <div class="main-val">{{ formatTemp(getTempStats(getSelectedItem(type)?.name || '').current) }}</div>
                        <div class="main-label">Indoor Temp</div>
                      </div>
                    </div>
                  </div>

                  <!-- DOOR: 3D Perspective Swing -->
                  <div *ngSwitchCase="'Door'" class="viz-door">
                    <div class="door-frame">
                      <div class="door-leaf" [class.open]="getSelectedItem(type)?.isActive" [class.locked]="!getSelectedItem(type)?.isActive">
                        <div class="door-handle"></div>
                        <i class="fas door-lock-icon" [ngClass]="getSelectedItem(type)?.isActive ? 'fa-unlock' : 'fa-lock'"></i>
                      </div>
                    </div>
                  </div>

                  <!-- WINDOW: Realistic Sliding -->
                  <div *ngSwitchCase="'Window'" class="viz-window">
                    <div class="window-pane">
                      <div class="window-leaf left" [class.open]="getSelectedItem(type)?.isActive"></div>
                    </div>
                    <div class="window-pane">
                      <div class="window-leaf right" [class.open]="getSelectedItem(type)?.isActive"></div>
                    </div>
                  </div>

                  <!-- CURTAIN: Dual Fabric Slide -->
                  <div *ngSwitchCase="'Curtain'" class="viz-curtain">
                    <div class="curtain-fabric left" [class.open]="getSelectedItem(type)?.isActive"></div>
                    <div class="curtain-fabric right" [class.open]="getSelectedItem(type)?.isActive"></div>
                  </div>

                  <!-- MOTION: Radar -->
                  <div *ngSwitchCase="'Motion'" class="viz-radar" [class.detecting]="getSelectedItem(type)?.isActive">
                    <div class="radar-circle">
                      <div class="radar-sweep"></div>
                      <div class="radar-blip"></div>
                    </div>
                  </div>

                  <!-- PREMIUM LIGHT BULB REDESIGN -->
                  <div *ngSwitchCase="'Light'" class="viz-bulb-premium" [class.on]="getSelectedItem(type)?.isActive">
                    <div class="bulb-container">
                      <svg viewBox="0 0 100 150" class="bulb-svg">
                        <defs>
                          <radialGradient id="bulbGlow" cx="50%" cy="40%" r="50%">
                            <stop offset="0%" stop-color="#fff8e1" stop-opacity="0.9" />
                            <stop offset="60%" stop-color="#ffb300" stop-opacity="0.4" />
                            <stop offset="100%" stop-color="#ff6f00" stop-opacity="0" />
                          </radialGradient>
                          <filter id="bulbSimpleGlow">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                          </filter>
                        </defs>
                        <!-- Glass -->
                        <path class="bulb-glass-path" d="M50,10 C30,10 15,30 15,55 C15,80 35,95 40,110 L60,110 C65,95 85,80 85,55 C85,30 70,10 50,10 Z" />
                        <!-- Internal Filament Structure -->
                        <path class="filament-wires" d="M45,110 L45,80 M55,110 L55,80" />
                        <path class="filament-main" d="M45,80 Q50,70 55,80" />
                        <!-- Metallic Base -->
                        <path class="bulb-base-top" d="M38,110 L62,110 Q62,115 60,120 L40,120 Q38,115 38,110 Z" />
                        <rect class="bulb-base-mid" x="40" y="120" width="20" height="5" rx="1" />
                        <rect class="bulb-base-mid" x="40" y="127" width="20" height="5" rx="1" />
                        <path class="bulb-base-bottom" d="M42,134 L58,134 Q58,142 50,145 Q42,142 42,134 Z" />
                        <!-- Glow Layer (Hidden when OFF) -->
                        <circle class="bulb-light-glow" cx="50" cy="55" r="40" fill="url(#bulbGlow)" />
                      </svg>
                    </div>
                  </div>

                  <!-- PREMIUM HUMIDITY HYDRO SPHERE -->
                  <div *ngSwitchCase="'Humidity'" class="viz-humidity-premium">
                    <div class="hydro-sphere">
                      <div class="hydro-glass"></div>
                      <div class="hydro-water" [style.height.%]="getDeviceHumidityValue(getSelectedItem(type)?.name || '')">
                        <svg class="hydro-waves" viewBox="0 0 200 20" preserveAspectRatio="none">
                          <path d="M0,10 C50,0 50,20 100,10 C150,0 150,20 200,10 L200,20 L0,20 Z" />
                        </svg>
                      </div>
                      <div class="hydro-content">
                        <div class="hydro-val">{{ getDeviceHumidityValue(getSelectedItem(type)?.name || '') }}%</div>
                        <div class="hydro-label">Humidity</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Card Footer: Controls -->
              <div class="sv-footer">
                <button class="sv-action-btn" (click)="toggleDevice(getSelectedItem(type)!)" 
                        [class.active]="getSelectedItem(type)?.isActive">
                  {{ getSelectedItem(type)?.isActive ? 'CLOSE / OFF' : 'OPEN / ON' }}
                </button>
              </div>
            </div>
          </ng-container>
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
      background: rgba(0, 0, 0, 0.45); /* Increased darkening for better contrast */
      backdrop-filter: none;
      z-index: 1;
    }
    
    /* 🏠 ROOM DETAILS MODAL REDESIGN */
    .view-detail-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(8px);
      z-index: 2000;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
    }

    .room-detail-modal {
      width: 100%;
      max-width: 1200px;
      max-height: 90vh;
      background: rgba(15, 23, 42, 0.8);
      backdrop-filter: blur(25px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 32px;
      position: relative;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
      animation: modal-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    @keyframes modal-pop {
      0% { opacity: 0; transform: scale(0.9) translateY(20px); }
      100% { opacity: 1; transform: scale(1) translateY(0); }
    }

    .rd-header {
      padding: 24px 40px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(255,255,255,0.02);
    }

    .rd-title h2 { font-size: 2rem; font-weight: 800; color: #fff; margin: 0; }
    .rd-title p { font-size: 0.9rem; color: #94a3b8; margin: 0; }

    .rd-close {
      width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1); color: #fff; display: flex;
      justify-content: center; align-items: center; cursor: pointer; transition: 0.3s;
    }
    .rd-close:hover { background: rgba(239, 68, 68, 0.2); border-color: #ef4444; color: #ef4444; transform: rotate(90deg); }

    .rd-content {
      flex: 1;
      overflow-y: auto;
      padding: 30px 40px;
    }


    /* ========== SENSOR VISUALIZATION GRID (3-COL) ========== */
    .sensor-visualization-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      padding: 0 10px;
      margin-top: 20px;
    }

    .sensor-viz-card {
      position: relative;
      background: rgba(15, 23, 42, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 20px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      min-height: 380px;
    }

    .sensor-viz-card:hover {
      transform: translateY(-8px) scale(1.02);
      border-color: rgba(34, 211, 238, 0.3);
      box-shadow: 0 20px 40px rgba(0,0,0,0.3);
    }

    .sensor-viz-card.alert-state {
      border-color: rgba(244, 63, 94, 0.4);
      background: rgba(244, 63, 94, 0.05);
    }

    /* Header: Type & Selector */
    .sv-header {
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(255,255,255,0.03);
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .sv-type-label { 
      font-weight: 700; color: #94a3b8; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 1.5px; 
    }
    .sv-status-orb {
      width: 10px; height: 10px; border-radius: 50%; background: #475569;
      box-shadow: 0 0 5px rgba(0,0,0,0.3);
    }
    .sv-status-orb.active { 
      background: #10b981; box-shadow: 0 0 15px #10b981; animation: pulse-green 2s infinite; 
    }
    @keyframes pulse-green { 0% { opacity: 1; } 50% { opacity: 0.4; } 100% { opacity: 1; } }

    .sv-selector {
      display: flex; gap: 6px; background: rgba(0,0,0,0.2); padding: 4px; border-radius: 99px;
    }
    .sv-select-pill {
      background: none; border: none; color: #64748b; font-size: 0.7rem; font-weight: 600;
      padding: 4px 10px; border-radius: 99px; cursor: pointer; transition: 0.2s;
    }
    .sv-select-pill.active { background: #38bdf8; color: white; box-shadow: 0 2px 8px rgba(56, 189, 248, 0.4); }

    /* Body: Animation Stage */
    .sv-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      position: relative;
      padding: 20px;
    }
    .sv-stage { width: 100%; height: 200px; display: flex; justify-content: center; align-items: center; }

    /* 🚪 DOOR 3D ANIMATION */
    .viz-door { perspective: 1000px; width: 120px; height: 180px; position: relative; }
    .door-frame {
      width: 100%; height: 100%; border: 4px solid #475569; border-bottom: none;
      position: relative; background: rgba(0,0,0,0.2);
    }
    .door-leaf {
      position: absolute; inset: 0; background: linear-gradient(135deg, #1e293b, #0f172a);
      border: 2px solid #334155; transform-origin: left; transition: 0.8s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex; justify-content: flex-end; align-items: center; padding-right: 15px;
    }
    .door-leaf.open { transform: rotateY(-110deg); box-shadow: 15px 0 30px rgba(0,0,0,0.5); }
    .door-handle { width: 12px; height: 12px; border-radius: 50%; background: #94a3b8; box-shadow: 0 0 10px rgba(0,0,0,0.5); }
    .door-lock-icon { position: absolute; top: 10px; left: 10px; font-size: 0.7rem; color: #ef4444; transition: 0.3s; }
    .door-leaf.locked .door-lock-icon { color: #10b981; }

    /* 🪟 WINDOW ANIMATION */
    .viz-window { width: 160px; height: 120px; background: rgba(14, 165, 233, 0.1); border: 4px solid #475569; position: relative; display: flex; }
    .window-pane {
      flex: 1; border: 1px solid rgba(255,255,255,0.1); position: relative; overflow: hidden;
      background: linear-gradient(135deg, rgba(255,255,255,0.05) 0%, transparent 50%);
    }
    .window-leaf {
      position: absolute; inset: 0; background: rgba(14, 165, 233, 0.1);
      border: 2px solid #64748b; transition: 0.6s ease-in-out;
    }
    .window-leaf.left.open { transform: translateX(-80%); }
    .window-leaf.right.open { transform: translateX(80%); }

    /* 🎭 CURTAIN ANIMATION */
    .viz-curtain { width: 180px; height: 140px; position: relative; background: rgba(0,0,0,0.2); overflow: hidden; }
    .curtain-fabric {
      position: absolute; top: 0; bottom: 0; width: 55%; background: linear-gradient(90deg, #334155 0%, #475569 20%, #334155 40%, #475569 60%, #334155 80%, #475569 100%);
      transition: 1s cubic-bezier(0.4, 0, 0.2, 1); z-index: 2;
    }
    .curtain-fabric.left { left: 0; transform-origin: left; }
    .curtain-fabric.right { right: 0; transform-origin: right; }
    .curtain-fabric.left.open { transform: scaleX(0.1); }
    .curtain-fabric.right.open { transform: scaleX(0.1); }

    /* 🌡️ PREMIUM THERMOSTAT DIAL */
    .viz-thermostat-premium { width: 200px; height: 200px; position: relative; }
    .thermo-dial { width: 100%; height: 100%; position: relative; }
    .thermo-svg { width: 100%; height: 100%; transform: rotate(-90deg); overflow: visible; }
    .dial-bg { fill: rgba(15, 23, 42, 0.4); stroke: rgba(255, 255, 255, 0.05); stroke-width: 8; }
    .dial-ring { 
      fill: none; stroke: url(#thermalRing); stroke-width: 8; stroke-linecap: round;
      stroke-dasharray: 534; /* 2 * PI * 85 */
      stroke-dashoffset: 534;
      transition: stroke-dashoffset 1s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      filter: drop-shadow(0 0 5px rgba(245, 158, 11, 0.3));
    }
    .dial-glass { 
      fill: rgba(255, 255, 255, 0.02); 
      stroke: rgba(255, 255, 255, 0.1); 
      stroke-width: 1;
    }
    .thermo-content {
      position: absolute; inset: 0; display: flex; flex-direction: column;
      justify-content: center; align-items: center; z-index: 10;
    }
    .thermo-content .main-val { font-size: 2.5rem; font-weight: 800; color: #fff; line-height: 1; }
    .thermo-content .main-label { font-size: 0.7rem; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-top: 5px; }
    
    /* Interactive Controls */
    .thermo-controls {
      display: flex; align-items: center; justify-content: center; gap: 15px; z-index: 5;
    }

    /* 📡 RADAR ANIMATION */
    .viz-radar { position: relative; width: 150px; height: 150px; }
    .radar-circle {
      width: 100%; height: 100%; border-radius: 50%;
      background: radial-gradient(circle, rgba(14, 165, 233, 0.1) 0%, rgba(14, 165, 233, 0.02) 100%);
      border: 2px solid rgba(14, 165, 233, 0.2);
      position: relative; overflow: hidden;
    }
    .radar-sweep {
      position: absolute; top: 50%; left: 50%; width: 50%; height: 50%;
      background: conic-gradient(from 0deg, rgba(34, 211, 238, 0.4) 0%, transparent 40%);
      transform-origin: top left;
      animation: radar-sweep 4s linear infinite;
    }
    @keyframes radar-sweep { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .radar-grid {
      position: absolute; inset: 0;
      background-image: radial-gradient(circle, rgba(14, 165, 233, 0.1) 1px, transparent 1px);
      background-size: 20px 20px;
    }
    .radar-blip {
      position: absolute; width: 8px; height: 8px; background: #22d3ee; border-radius: 50%;
      top: 30%; left: 60%; opacity: 0;
      box-shadow: 0 0 15px #22d3ee;
    }
    .viz-radar.detecting .radar-blip { animation: blip 1s infinite; }
    @keyframes blip { 0% { opacity: 0; transform: scale(0.5); } 50% { opacity: 1; transform: scale(1.2); } 100% { opacity: 0; transform: scale(1.5); } }
    .radar-label { margin-top: 10px; font-size: 0.75rem; color: #38bdf8; font-weight: 700; letter-spacing: 2px; }

    /* 🌫️ SMOKE DETECTOR ANIMATION */
    .viz-smoke-detector { position: relative; width: 140px; height: 140px; }
    .detector-base {
      width: 100%; height: 100%; border-radius: 50%;
      background: linear-gradient(135deg, #334155, #1e293b);
      border: 4px solid #475569;
      position: relative; box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .detector-chamber {
      position: absolute; top: 50%; left: 50%; width: 70%; height: 70%;
      transform: translate(-50%, -50%); border-radius: 50%;
      background: #0f172a; border: 2px solid #334155;
      overflow: hidden;
    }
    .smoke-particle {
      position: absolute; width: 20px; height: 20px; background: rgba(255,255,255,0.1);
      border-radius: 50%; filter: blur(10px);
    }
    .p1 { top: 70%; left: 20%; animation: particle-drift 3s infinite; }
    .p2 { top: 60%; left: 50%; animation: particle-drift 4s infinite 1s; }
    .p3 { top: 80%; left: 40%; animation: particle-drift 5s infinite 2s; }
    @keyframes particle-drift { 
      0% { transform: translate(0,0) scale(1); opacity: 0; }
      50% { opacity: 0.5; }
      100% { transform: translate(10px, -40px) scale(1.5); opacity: 0; }
    }
    .detector-led {
      position: absolute; top: 15%; right: 15%; width: 8px; height: 8px; border-radius: 50%;
      background: #475569; transition: 0.3s;
    }
    .viz-smoke-detector.alarm .detector-led { background: #ef4444; box-shadow: 0 0 10px #ef4444; animation: flash-red 0.5s infinite; }
    @keyframes flash-red { 0% { opacity: 1; } 50% { opacity: 0.2; } 100% { opacity: 1; } }

    /* 💧 PREMIUM HUMIDITY HYDRO SPHERE */
    .viz-humidity-premium {
      width: 160px; height: 160px; position: relative;
    }
    .hydro-sphere {
      width: 100%; height: 100%; border-radius: 50%;
      background: rgba(255, 255, 255, 0.03);
      border: 2px solid rgba(255, 255, 255, 0.1);
      position: relative; overflow: hidden;
      box-shadow: inset 0 0 20px rgba(0, 0, 0, 0.5), 0 10px 30px rgba(0, 0, 0, 0.3);
    }
    .hydro-glass {
      position: absolute; inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 50%, rgba(255,255,255,0.05) 100%);
      pointer-events: none; z-index: 10;
    }
    .hydro-water {
      position: absolute; bottom: 0; left: 0; width: 100%;
      background: linear-gradient(180deg, #38bdf8 0%, #0369a1 100%);
      transition: height 1.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      z-index: 5;
    }
    .hydro-waves {
      position: absolute; top: -15px; left: 0; width: 200%; height: 20px;
      fill: #38bdf8; animation: hydro-wave-move 4s linear infinite;
    }
    @keyframes hydro-wave-move { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    .hydro-content {
      position: absolute; inset: 0; display: flex; flex-direction: column; 
      justify-content: center; align-items: center; z-index: 15;
    }
    .hydro-val { font-size: 2.2rem; font-weight: 800; color: #fff; text-shadow: 0 4px 10px rgba(0,0,0,0.5); }
    .hydro-label { font-size: 0.7rem; font-weight: 700; color: rgba(255,255,255,0.6); text-transform: uppercase; letter-spacing: 1px; }

    /* 💡 PREMIUM LIGHT BULB REDESIGN */
    .viz-bulb-premium { 
      position: relative; width: 140px; height: 180px; 
      display: flex; justify-content: center; align-items: center;
    }
    .bulb-container { width: 100%; height: 100%; filter: drop-shadow(0 0 0px rgba(251, 191, 36, 0)); transition: 0.5s; }
    .viz-bulb-premium.on .bulb-container { filter: drop-shadow(0 0 20px rgba(251, 191, 36, 0.4)); }
    .bulb-svg { width: 100%; height: 100%; overflow: visible; }
    .bulb-glass-path { 
      fill: rgba(255, 255, 255, 0.05); 
      stroke: rgba(255, 255, 255, 0.15); 
      stroke-width: 1.5;
      transition: 0.5s;
    }
    .viz-bulb-premium.on .bulb-glass-path { 
      fill: rgba(251, 191, 36, 0.1); 
      stroke: rgba(251, 191, 36, 0.5); 
    }
    .filament-wires { stroke: #475569; stroke-width: 1; fill: none; transition: 0.5s; }
    .filament-main { stroke: #475569; stroke-width: 2; fill: none; stroke-linecap: round; transition: 0.5s; }
    .viz-bulb-premium.on .filament-wires { stroke: #f59e0b; }
    .viz-bulb-premium.on .filament-main { 
      stroke: #fbbf24; 
      filter: url(#bulbSimpleGlow); 
      animation: filament-pulse 0.2s infinite alternate;
    }
    @keyframes filament-pulse { 
      from { stroke-width: 2; opacity: 0.8; } 
      to { stroke-width: 2.5; opacity: 1; } 
    }
    .bulb-base-top, .bulb-base-bottom { fill: #475569; transition: 0.5s; }
    .bulb-base-mid { fill: #334155; transition: 0.5s; }
    .viz-bulb-premium.on .bulb-base-top { fill: #64748b; }
    .bulb-light-glow { 
      opacity: 0; 
      transform: scale(0.5); 
      transform-origin: center; 
      transition: 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275); 
      pointer-events: none;
    }
    .viz-bulb-premium.on .bulb-light-glow { opacity: 1; transform: scale(1.1); }
    .bulb-lux { margin-top: 10px; font-weight: 700; color: #fbbf24; font-size: 1.1rem; }

    /* Footer: Info */
    .sv-footer {
      padding: 12px 20px; background: rgba(0,0,0,0.2); display: flex; justify-content: space-between; align-items: center;
    }
    .sv-action-btn {
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      color: #94a3b8; padding: 6px 14px; border-radius: 8px; font-size: 0.75rem; font-weight: 700;
      cursor: pointer; transition: 0.3s;
    }
    .sv-action-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
    .sv-action-btn.active { background: #ef4444; color: #fff; border-color: transparent; }
    .sv-sensor-id { font-size: 0.65rem; color: #475569; font-family: monospace; }

    /* Light Mode Overrides for Sensors */
    :host-context([data-theme='light']) .sensor-viz-card { background: rgba(255,255,255,0.5); border-color: rgba(0,0,0,0.05); }
    :host-context([data-theme='light']) .sv-header { background: rgba(0,0,0,0.02); }
    :host-context([data-theme='light']) .sv-type-label { color: #475569; }
    :host-context([data-theme='light']) .sv-selector { background: rgba(0,0,0,0.05); }
    :host-context([data-theme='light']) .thermo-value .value { color: #0f172a; }
    :host-context([data-theme='light']) .sv-action-btn { background: #fff; color: #475569; border: 1px solid #e2e8f0; }

    /* 💧 WATER LEAK ANIMATION */
    .viz-leak { position: relative; width: 80px; height: 100px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .viz-leak .fa-tint { font-size: 3rem; color: #3b82f6; position: relative; z-index: 2; transition: 0.3s; }
    .leak-pulse { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); width: 20px; height: 20px; background: #3b82f6; border-radius: 50%; opacity: 0; }
    .viz-leak.danger .fa-tint { color: #ef4444; animation: shake 0.5s infinite; }
    .viz-leak.danger .leak-pulse { animation: leak-ping 1.5s infinite; background: #ef4444; }
    @keyframes leak-ping { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.8; } 100% { transform: translate(-50%, -50%) scale(4); opacity: 0; } }
    .leak-status { margin-top: 15px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; color: #94a3b8; }
    .viz-leak.danger .leak-status { color: #ef4444; }

    /* ☁️ AIR QUALITY ANIMATION */
    .viz-air { position: relative; width: 120px; height: 120px; }
    .air-ring { width: 100px; height: 100px; border: 4px solid #10b981; border-radius: 50%; display: flex; align-items: center; justify-content: center; animation: spin-slow 10s linear infinite; }
    .air-value { animation: reverse-spin 10s linear infinite; font-size: 1.5rem; font-weight: 800; color: #fff; display: flex; flex-direction: column; align-items: center; }
    .air-value span { font-size: 0.6rem; opacity: 0.7; }
    @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes reverse-spin { from { transform: rotate(0deg); } to { transform: rotate(-360deg); } }

    /* ⚙️ DEFAULT SENSOR STYLE */
    .viz-default { display: flex; flex-direction: column; align-items: center; gap: 10px; opacity: 0.8; }
    .default-icon { width: 60px; height: 60px; background: rgba(255,255,255,0.05); border: 1px dashed rgba(255,255,255,0.2); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; color: #94a3b8; }
    .default-name { font-size: 0.75rem; color: #64748b; font-weight: 500; text-align: center; }
    .default-val { font-size: 1.2rem; font-weight: 700; color: #fff; }

    /* RESPONSIVE GRID */
    @media (max-width: 1400px) { .sensor-visualization-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 900px) { .sensor-visualization-grid { grid-template-columns: 1fr; } }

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

    .alarm-toast.rule-alert {
      border-left-color: #ef4444;
      background: linear-gradient(135deg, rgba(239, 68, 68, 0.15), rgba(248, 113, 113, 0.1));
      box-shadow: 0 10px 40px rgba(239, 68, 68, 0.4), 0 0 20px rgba(248, 113, 113, 0.2);
      animation: pulse-alert 2s infinite;
      border: 1px solid rgba(239, 68, 68, 0.3);
    }
    .alarm-toast.rule-alert .toast-icon {
      background: linear-gradient(135deg, rgba(239, 68, 68, 0.3), rgba(248, 113, 113, 0.2));
      color: #f87171;
      box-shadow: 0 0 15px rgba(239, 68, 68, 0.4);
    }
    .alarm-toast.rule-alert .toast-title {
      color: #f87171;
      font-weight: 800;
      text-shadow: 0 0 10px rgba(239, 68, 68, 0.3);
    }
    .alarm-toast.rule-alert .toast-desc {
      color: #fecaca;
      font-weight: 500;
    }
    @keyframes pulse-alert {
      0%, 100% {
        opacity: 1;
        transform: scale(1);
        box-shadow: 0 10px 40px rgba(239, 68, 68, 0.4), 0 0 20px rgba(248, 113, 113, 0.2);
      }
      50% {
        opacity: 0.95;
        transform: scale(1.02);
        box-shadow: 0 15px 50px rgba(239, 68, 68, 0.6), 0 0 30px rgba(248, 113, 113, 0.4);
      }
    }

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

    /* Premium Weather Widget */
    .weather-support-stack { grid-column: span 1; }
    
    .premium-weather-card {
      background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%) !important;
      position: relative;
      overflow: hidden;
      padding: 0 !important;
      border: 1px solid rgba(255,255,255,0.2) !important;
      color: #fff;
      display: flex; flex-direction: column; justify-content: center;
      min-height: 140px; /* Reduced height */
    }
    
    .premium-weather-card.compact { padding: 12px 16px !important; }

    .premium-weather-card::before {
      content: '';
      position: absolute;
      top: -50%; left: -50%;
      width: 200%; height: 200%;
      background: radial-gradient(circle, rgba(255,255,255,0.2) 0%, transparent 60%);
      animation: rotate-shine 20s linear infinite;
    }
    @keyframes rotate-shine { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }

    .weather-header {
      padding: 16px 20px 0 20px;
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .weather-header.compact-header { padding: 0; margin-bottom: 10px; }
    
    .loc-badge {
      background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      padding: 4px 10px;
      border-radius: 99px;
      font-size: 0.8rem;
      font-weight: 600;
      display: flex; align-items: center; gap: 6px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.1);
    }
    
    .current-main { display: flex; align-items: center; gap: 12px; }
    .main-icon { font-size: 2.5rem; filter: drop-shadow(0 5px 15px rgba(0,0,0,0.2)); }
    .main-temp { display: flex; flex-direction: column; text-align: right; }
    .main-temp .val { font-size: 2rem; font-weight: 800; line-height: 1; text-shadow: 0 4px 10px rgba(0,0,0,0.2); }
    .main-temp .cond { font-size: 0.8rem; opacity: 0.9; font-weight: 500; }

    .weather-scroll {
      display: flex;
      gap: 12px;
      overflow-x: auto;
      padding: 0 24px 24px 24px;
      position: relative;
      z-index: 2;
    }
    .weather-scroll.compact-scroll { padding: 0; gap: 8px; align-items: center; overflow-x: auto; -ms-overflow-style: none; scrollbar-width: none; }
    .weather-scroll.compact-scroll::-webkit-scrollbar { display: none; }
    
    .day-card {
      min-width: 60px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 8px 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      backdrop-filter: blur(5px);
      transition: all 0.2s;
    }
    .day-card.today { background: rgba(255, 255, 255, 0.25); border-color: rgba(255, 255, 255, 0.4); transform: scale(1.05); font-weight: 700; }
    
    .d-name { font-size: 0.7rem; opacity: 0.9; }
    .d-icon { font-size: 1.2rem; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1)); }
    .d-range { font-size: 0.7rem; font-weight: 600; opacity: 0.9; }

    /* Light Mode Overrides for Weather - Dark Glass */
    :host-context(.cyber-shell[data-theme='light']) .premium-weather-card {
      background: rgba(15, 23, 42, 0.7) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      color: #ffffff;
    }
    :host-context(.cyber-shell[data-theme='light']) .loc-badge {
       background: rgba(255, 255, 255, 0.1);
       color: #ffffff;
       border: 1px solid rgba(255, 255, 255, 0.15);
    }
    :host-context(.cyber-shell[data-theme='light']) .day-card {
      background: rgba(255, 255, 255, 0.05);
      color: #ffffff;
    }
    :host-context(.cyber-shell[data-theme='light']) .day-card.today {
      background: rgba(59, 130, 246, 0.2);
      border-color: rgba(59, 130, 246, 0.4);
    }

    /* PREMIUM SUPPORT BUTTON - Artistic Overhaul */
    .premium-support-btn {
      position: relative;
      background: linear-gradient(135deg, #065f46 0%, #064e3b 100%);
      padding: 12px 24px;
      border-radius: 20px;
      border: 1px solid rgba(16, 185, 129, 0.3);
      box-shadow: 0 10px 30px rgba(16, 185, 129, 0.2), inset 0 1px 1px rgba(255,255,255,0.1);
      transform: perspective(1000px) rotateX(10deg);
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      overflow: hidden;
    }
    
    .premium-support-btn:hover {
      transform: perspective(1000px) rotateX(0deg) translateY(-8px) scale(1.05);
      box-shadow: 0 25px 50px rgba(16, 185, 129, 0.4), 0 0 20px rgba(16, 185, 129, 0.3);
      filter: brightness(1.1);
    }
    
    .premium-support-btn:active { transform: scale(0.98) translateY(-4px); }

    /* Scan-line Animation */
    .premium-support-btn::after {
      content: '';
      position: absolute;
      top: -100%;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(to bottom, transparent, rgba(16, 185, 129, 0.2), transparent);
      animation: support-scan 4s linear infinite;
    }
    @keyframes support-scan {
      0% { top: -100%; }
      30% { top: 100%; }
      100% { top: 100%; }
    }

    .support-glow {
      position: absolute; width: 100%; height: 100%;
      background: radial-gradient(circle at center, rgba(16, 185, 129, 0.2) 0%, transparent 70%);
      top: 0; left: 0;
      animation: pulse-glow-neon 4s infinite;
      pointer-events: none;
    }
    @keyframes pulse-glow-neon { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.6; } }

    .support-content {
      position: relative; z-index: 2;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    
    .support-icon-box {
      width: 44px; height: 44px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      border-radius: 14px;
      display: grid; place-items: center;
      backdrop-filter: blur(10px);
      box-shadow: inset 0 0 10px rgba(16, 185, 129, 0.2);
    }
    .sup-svg { width: 22px; height: 22px; fill: none; stroke: #10b981; stroke-width: 2.5; filter: drop-shadow(0 0 5px rgba(16, 185, 129, 0.5)); }
    
    .support-text { display: flex; flex-direction: column; align-items: flex-start; flex: 1; }
    .sup-title { font-size: 1rem; font-weight: 800; color: #ffffff; letter-spacing: 0.5px; text-transform: uppercase; }
    .sup-subtitle { font-size: 0.75rem; color: rgba(255,255,255,0.7); font-weight: 500; }
    
    .support-action {
      width: 32px; height: 32px;
      background: #10b981;
      border-radius: 10px;
      display: grid; place-items: center;
      color: #fff;
      box-shadow: 0 5px 15px rgba(16, 185, 129, 0.4);
      transition: all 0.3s;
    }
    .premium-support-btn:hover .support-action { transform: rotate(90deg); background: #34d399; }
    .support-action svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 3; }

    /* Light Mode Support Override - Consistent Neon Artistry */
    :host-context([data-theme='light']) .premium-support-btn,
    :host-context(.cyber-shell[data-theme='light']) .premium-support-btn {
       background: linear-gradient(135deg, #064e3b 0%, #065f46 100%) !important;
       border: 1px solid #10b981 !important;
       box-shadow: 0 15px 35px rgba(16, 185, 129, 0.3), 0 0 15px rgba(16, 185, 129, 0.2) !important;
       filter: none !important;
    }
    :host-context([data-theme='light']) .premium-support-btn .sup-svg,
    :host-context(.cyber-shell[data-theme='light']) .premium-support-btn .sup-svg {
       stroke: #34d399 !important;
    }
    :host-context([data-theme='light']) .sup-title,
    :host-context(.cyber-shell[data-theme='light']) .sup-title { color: #ffffff !important; }
    :host-context([data-theme='light']) .sup-subtitle,
    :host-context(.cyber-shell[data-theme='light']) .sup-subtitle { color: rgba(255, 255, 255, 0.8) !important; }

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

    /* Light Mode Filter Buttons - High Contrast */
    :host-context(.cyber-shell[data-theme='light']) .filter-btn {
      color: rgba(255, 255, 255, 0.8);
      background: rgba(255, 255, 255, 0.05);
      border-color: rgba(255, 255, 255, 0.1);
    }
    :host-context(.cyber-shell[data-theme='light']) .filter-btn:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.15);
    }
    :host-context(.cyber-shell[data-theme='light']) .filter-btn.active {
      color: #ffffff;
      background: #2563eb;
      border-color: #3b82f6;
    }

    /* Light Mode Filter Buttons - High Contrast */
    :host-context(.cyber-shell[data-theme='light']) .filter-btn {
      color: rgba(255, 255, 255, 0.8);
      background: rgba(255, 255, 255, 0.05);
      border-color: rgba(255, 255, 255, 0.1);
    }
    :host-context(.cyber-shell[data-theme='light']) .filter-btn:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.15);
    }
    :host-context(.cyber-shell[data-theme='light']) .filter-btn.active {
      color: #ffffff;
      background: #2563eb;
      border-color: #3b82f6;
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
    
    /* Light Mode Text for Notifications */
    :host-context(.cyber-shell[data-theme='light']) .ni-d {
      color: rgba(255, 255, 255, 0.6) !important;
    }
    :host-context(.cyber-shell[data-theme='light']) .ni-t {
      color: #ffffff !important;
    }
    
    /* Light Mode Text for Notifications */
    :host-context(.cyber-shell[data-theme='light']) .ni-d {
      color: rgba(255, 255, 255, 0.6) !important;
    }
    :host-context(.cyber-shell[data-theme='light']) .ni-t {
      color: #ffffff !important;
    }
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
      scrollbar-width: none;  /* Firefox */
      -ms-overflow-style: none;  /* IE/Edge */
    }
    .rooms-grid-4col::-webkit-scrollbar { display: none; }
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
  background: transparent !important;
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
    /* Light theme overlay - Dark tinted to show neon background */
    :host[data-theme="light"] .glass-overlay {
      background: rgba(15, 23, 42, 0.4); 
      backdrop-filter: blur(8px);
    }

    /* Redesign Light Mode Dashboard for High Contrast */
    :host-context(.cyber-shell[data-theme='light']) .section-header h3,
    :host-context(.cyber-shell[data-theme='light']) .sa-header h4,
    :host-context(.cyber-shell[data-theme='light']) .widget-header h3,
    :host-context(.cyber-shell[data-theme='light']) .widget-header h4,
    :host-context(.cyber-shell[data-theme='light']) .ni-t,
    :host-context(.cyber-shell[data-theme='light']) .rt-t,
    :host-context([data-theme='light']) .sensor-analytics-inline h4 {
       color: #ffffff !important;
       text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }

    :host-context(.cyber-shell[data-theme='light']) .sa-header p,
    :host-context(.cyber-shell[data-theme='light']) .ni-d,
    :host-context(.cyber-shell[data-theme='light']) .rt-d,
    :host-context(.cyber-shell[data-theme='light']) .section-header p,
    :host-context(.cyber-shell[data-theme='light']) .sensor-analytics-inline p,
    :host-context(.cyber-shell[data-theme='light']) .sensor-analytics-inline h4,
    :host-context(.cyber-shell[data-theme='light']) .sensor-analytics-inline .sa-header h4,
    :host-context(.cyber-shell[data-theme='light']) .sensor-analytics-inline h5 {
       color: #ffffff !important;
       text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }

    /* Widget Cards in Light Mode - Dark Glass */
    :host-context(.cyber-shell[data-theme='light']) .widget-card:not(.premium-weather-card) {
      background: rgba(15, 23, 42, 0.6) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      backdrop-filter: blur(20px) !important;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4) !important;
    }

    /* Room Cards Glowing Effect */
    :host-context(.cyber-shell[data-theme='light']) .room-card-new {
      box-shadow: 0 4px 20px rgba(59, 130, 246, 0.25);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    :host-context(.cyber-shell[data-theme='light']) .room-card-new:hover {
      box-shadow: 0 0 30px rgba(59, 130, 246, 0.4), 0 0 60px rgba(59, 130, 246, 0.2);
    }

    /* Sensor Analytics Visibility Overhaul - High Visibility for Light Mode */
    :host-context([data-theme='light']) .sensor-analytics-inline,
    :host-context(.cyber-shell[data-theme='light']) .sensor-analytics-inline {
       background: rgba(15, 23, 42, 0.75) !important; /* Deep Dark Glass for High Contrast */
       box-shadow: 0 20px 50px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.05) !important;
       border: 1px solid rgba(255, 255, 255, 0.1) !important;
       backdrop-filter: blur(25px) !important;
       border-radius: 24px !important;
       padding: 24px !important;
    }

    /* Fixing Filter Buttons visibility in Light Mode */
    :host-context([data-theme='light']) .filter-btn {
       background: rgba(255, 255, 255, 0.1) !important;
       color: #ffffff !important;
       border: 1px solid rgba(255,255,255,0.15) !important;
       text-shadow: 0 1px 2px rgba(0,0,0,0.5);
    }
    :host-context([data-theme='light']) .filter-btn:hover {
       background: rgba(255, 255, 255, 0.2) !important;
       border-color: rgba(255, 255, 255, 0.3) !important;
    }
    :host-context([data-theme='light']) .filter-btn.active {
       background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
       color: #ffffff !important;
       box-shadow: 0 0 15px rgba(59, 130, 246, 0.5) !important;
       border: none !important;
    }

    /* Ensuring "No Sensor Data" elements are white and visible */
    :host-context([data-theme='light']) .ni-c h3,
    :host-context([data-theme='light']) .ni-c p,
    :host-context([data-theme='light']) .ni-c .ni-icon {
       color: #ffffff !important;
       text-shadow: 0 2px 8px rgba(0,0,0,0.6) !important;
    }

    /* Secondary Controls (Time Selectors) Visibility */
    :host-context([data-theme='light']) .time-filter-pill {
       background: rgba(0, 0, 0, 0.3) !important;
       border: 1px solid rgba(255,255,255,0.1) !important;
    }
    :host-context([data-theme='light']) .time-btn {
       color: rgba(255,255,255,0.6) !important;
    }
    :host-context([data-theme='light']) .time-btn.active {
       background: rgba(255,255,255,0.15) !important;
       color: #ffffff !important;
    }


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

  // ITEM GROUPING & SELECTION (Sensors & Actuators)
  selectedSensorIds = signal<Record<string, string>>({});
  selectedWindowNum = signal<Record<string, number>>({});

  groupedItems = computed(() => {
    const devices = this.roomDevices();
    const groups: Record<string, Device[]> = {};

    devices.forEach(d => {
      let type = 'Other';
      const nameStr = (d.name || '').toLowerCase();
      const rawType = (d.sensorType || '').toLowerCase();

      // Detection & Mapping
      if (nameStr.includes('temp') || nameStr.includes('heat') || rawType.includes('heat') || rawType.includes('temp')) type = 'Temperature';
      else if (nameStr.includes('motion') || rawType.includes('motion')) type = 'Motion';
      else if (nameStr.includes('smoke') || rawType.includes('smoke')) type = 'Smoke';
      else if (nameStr.includes('humid') || rawType.includes('humid')) type = 'Humidity';
      else if (nameStr.includes('light') || nameStr.includes('chandelier') || nameStr.includes('lamp') || rawType.includes('light')) type = 'Light';
      else if (nameStr.includes('door') || rawType.includes('lock')) type = 'Door';
      else if (nameStr.includes('window')) type = 'Window';
      else if (nameStr.includes('curtain')) type = 'Curtain';
      else if (nameStr.includes('water') || nameStr.includes('leak') || rawType.includes('leak')) type = 'Water Leak';
      else if (nameStr.includes('co2') || nameStr.includes('air') || rawType.includes('co2')) type = 'Air Quality';
      else if (rawType && rawType !== 'other') type = d.sensorType!;
      else if (this.isSensor(d)) type = 'Sensor';
      else if (this.isActuator(d)) type = 'Device';

      if (!groups[type]) groups[type] = [];
      groups[type].push(d);
    });

    return groups;
  });

  getSelectedItem(type: string): Device | null {
    const group = this.groupedItems()[type];
    if (!group || group.length === 0) return null;
    const selectedId = this.selectedSensorIds()[type];
    return group.find(d => d.id === selectedId) || group[0];
  }

  getGroupedTypes(): string[] {
    const order = ['Temperature', 'Humidity', 'Motion', 'Smoke', 'Light', 'Door', 'Window', 'Curtain', 'Water Leak', 'Air Quality'];
    const types = Object.keys(this.groupedItems());
    return types.sort((a, b) => {
      let idxA = order.indexOf(a);
      let idxB = order.indexOf(b);
      if (idxA === -1) idxA = 99;
      if (idxB === -1) idxB = 99;
      return idxA - idxB;
    });
  }

  selectSensorForType(type: string, id: string) {
    this.selectedSensorIds.update(s => ({ ...s, [type]: id }));
    const item = this.groupedItems()[type]?.find(d => d.id === id);
    if (item) {
      this.fetchDeviceStats(item.name);
    }
  }

  adjustTargetTemp(delta: number) {
    this.tempTarget.update(v => {
      const newVal = Math.min(30, Math.max(16, v + delta));
      if (newVal !== v) this.playClickSound();
      return newVal;
    });
  }

  // Sensor Analytics (Restored)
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

  // CHILD STATS (Restored)
  childStats = signal({
    stars: 0,
    studyTime: 0,
    tasks: [] as any[],
    mood: 'happy'
  });

  Math = Math; // Expose Math to template

  // Dependencies
  public api = inject(DashboardApiService);
  public themeService = inject(ThemeService);
  private ngZone = inject(NgZone);
  private router = inject(Router);
  public authService = inject(AuthService);
  private http = inject(HttpClient);
  private elementRef = inject(ElementRef);
  private datePipe = inject(DatePipe);
  private subAccountService = inject(SubAccountService);
  private deviceService = inject(DeviceService);
  public signalRService = inject(SignalRService);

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

  openSupport() {
    this.router.navigate(['/' + this.userRole + '/support']);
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

    // Subscribe to device service for real-time updates
    this.subs.add(
      this.deviceService.devices$.subscribe((data: Device[]) => {
        this.devices.set(data);

        // Fetch stats for all sensors
        data.filter(d => this.isSensor(d)).forEach(sensor => {
          this.fetchDeviceStats(sensor.name);
        });
      })
    );

    // Initial device load
    this.deviceService.loadDevices();

    // Auto-refresh sensor data every 2 seconds
    this.historyPollingInterval = setInterval(() => {
      this.refreshLiveReadings();

      // Also update graph if a sensor is selected (every 2s is fine for live graph)
      if (this.selectedHistorySensor()) {
        this.fetchSensorHistory(this.selectedHistorySensor());
      }
    }, 2000);
  }

  refreshLiveReadings() {
    this.api.getLatestReadings().subscribe({
      next: (readings) => {
        readings.forEach((r: any) => {
          // Use Case-Sensitive DeviceName from Backend
          const name = r.DeviceName || r.deviceName;
          if (!name) return;

          const stats = this.deviceStats.get(name);
          if (stats) {
            // Update current value
            stats.current = r.value;
            // Simple min/max update
            if (r.value < stats.min) stats.min = r.value;
            if (r.value > stats.max) stats.max = r.value;
          } else {
            // Initialize if missing
            this.deviceStats.set(name, {
              min: r.value,
              max: r.value,
              avg: r.value,
              current: r.value
            });
          }
        });
      },
      error: (err) => {
        console.error('Failed to refresh live readings:', err);
      }
    });
  }

  filterRoomsForChild() {
    const user = this.authService.currentUser;
    if (!user?.allowedRoomIds || user.allowedRoomIds.length === 0) {
      return;
    }

    // Filter rooms to only show allowed ones
    this.rooms.set(this.rooms().filter(room => {
      return user.allowedRoomIds!.includes(room.id);
    }));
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
    // DISABLED: Readings API endpoint doesn't exist - preventing 401 errors
    return;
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


    const humiditySensor = roomDevicesList.find(d =>
      d.sensorType?.toLowerCase() === 'humidity' ||
      d.name.toLowerCase().includes('humidity')
    );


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
          temp: Math.round((min + max) / 2),
          min: min,
          max: max,
          desc: this.getWeatherDesc(code)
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

  // Robust Room Device Matching (ID + Name Fallback)
  roomDevices = computed(() => {
    const room = this.selectedRoom();
    if (!room) return [];

    return this.devices().filter(d => {
      // 1. Direct ID match (most accurate)
      if (d.subAccountId === room.id) return true;

      // 2. Room Name match (case-insensitive fallback)
      if (d.room && room.name && d.room.toLowerCase().trim() === room.name.toLowerCase().trim()) return true;

      // 3. Serial Number hint (last resort for seeder-specific naming)
      if (room.name && d.serialNumber.toLowerCase().includes(room.name.toLowerCase().replace(' ', '').trim())) return true;

      return false;
    });
  });

  // Helper functions for device type checking
  isSensor(device: Device): boolean {
    if (!device) return false;
    const typeStr = String(device.type || '').toLowerCase();
    const nameStr = (device.name || '').toLowerCase();

    return typeStr === '0' ||
      typeStr === 'sensor' ||
      nameStr.includes('sensor') ||
      !!device.sensorType;
  }

  isActuator(device: Device): boolean {
    if (!device) return false;
    const typeStr = String(device.type || '').toLowerCase();
    const nameStr = (device.name || '').toLowerCase();

    return typeStr === '1' ||
      typeStr === 'actuator' ||
      nameStr.includes('light') ||
      nameStr.includes('door') ||
      nameStr.includes('curtain') ||
      nameStr.includes('window');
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

    // Hide global voice assistant
    document.body.classList.add('hide-voice-assistant');

    // Initialize groupings after a microtask to ensure roomDevices computed has updated
    setTimeout(() => {
      this.selectedSensorIds.set({});
      this.selectedWindowNum.set({});
      const types = this.getGroupedTypes();
      types.forEach(type => {
        const first = this.groupedItems()[type]?.[0];
        if (first) {
          this.selectSensorForType(type, first.id);
          // For windows, also set default window number
          if (type === 'Window') {
            const nums = this.getWindowNumbers(type);
            if (nums.length > 0) {
              this.selectedWindowNum.update(s => ({ ...s, [type]: nums[0] }));
            }
          }
        }
      });

      // Fetch stats for any sensors in this room
      this.roomDevices().forEach(device => {
        if (this.isSensor(device)) {
          this.fetchDeviceStats(device.name);
        }
      });
    }, 0);

    // Sync global vars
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
    document.body.classList.remove('hide-voice-assistant');
    this.generateNotifications(); // Update list on exit
    setTimeout(() => this.initEnergyChart(), 50);
  }

  // LEGACY ACTUATOR METHODS REMOVED - Using groupedItems now
  // Legacy methods removed as groupedItems is used now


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
      const name = device.name;
      let partnerName = '';
      if (name.includes(' - Left')) partnerName = name.replace(' - Left', ' - Right');
      else if (name.includes(' - Right')) partnerName = name.replace(' - Right', ' - Left');

      if (partnerName) {
        const partner = this.roomDevices().find(d => d.name === partnerName);
        if (partner && partner.isActive) {
          // Close the partner window - DeviceService will handle state update
          this.deviceService.controlDevice(partner.id, 'toggle').subscribe();
        }
      }
    }

    // Note: No need to update device.isActive here - the DeviceService
    // will handle optimistic updates and notify all subscribers via devices$

    this.deviceService.controlDevice(device.id, 'toggle').subscribe({
      next: () => {
        this.toast(`${device.name} updated`, 'success');
        // No need to call loadDevices() - subscription handles it
      },
      error: () => {
        this.toast(`Failed to update ${device.name}`, 'error');
        // Force reload on error to sync with backend state
        this.deviceService.loadDevices();
      }
    });
  }



  getWindowNumbers(type: string): number[] {
    const windows = this.groupedItems()[type] || [];
    const numbers = new Set<number>();
    windows.forEach(w => {
      const match = w.name.match(/Window (\d+)/);
      if (match) numbers.add(parseInt(match[1]));
    });
    return Array.from(numbers).sort();
  }

  selectWindowNumber(type: string, num: number) {
    this.selectedWindowNum.update(s => ({ ...s, [type]: num }));
    // Auto-select left side of this window
    const windows = this.groupedItems()[type] || [];
    const leftWindow = windows.find(w => w.name.includes(`Window ${num} - Left`));
    if (leftWindow) {
      this.selectSensorForType(type, leftWindow.id);
    }
  }

  selectWindowSideInCard(type: string, side: string) {
    const currentNum = this.selectedWindowNum()[type] || 1;
    const windows = this.groupedItems()[type] || [];
    const targetWindow = windows.find(w => w.name.includes(`Window ${currentNum} - ${side}`));
    if (targetWindow) {
      this.selectSensorForType(type, targetWindow.id);
    }
  }

  isWindowSideSelected(type: string, side: string): boolean {
    const selected = this.getSelectedItem(type);
    if (!selected) return false;
    return selected.name.includes(` - ${side}`);
  }

  toggleLights() {
    if (this.selectedRoom()) {
      const room = this.selectedRoom()!;
      room.lights = !room.lights;
      this.lightPercent.set(room.lights ? 80 : 0);

      const light = (this.groupedItems()['Light'] || []).find((d: Device) => true);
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
    this.moodLighting.update((v: boolean) => !v);
    if (this.moodLighting()) this.playClickSound();
  }

  toggleLightSlider() {
    this.lightPercent.update((v: number) => v === 0 ? 80 : 0);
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
            next: () => { /* Brightness saved */ },
            error: () => { /* Failed to save brightness */ }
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

    const minutesMap: Record<string, number> = {
      '10m': 10,
      '1h': 60,
      '6h': 360,
      '12h': 720,
      '24h': 1440,
      '1w': 10080
    };
    const minutes = minutesMap[this.selectedTimeRange()] || 1440;
    const hours = minutes / 60;

    console.log('fetchSensorHistory called:', sensorType, 'hours:', hours);

    // Fetch all devices to find the device ID for the selected sensor type
    this.api.getDevices().subscribe({
      next: (devices) => {
        // Find best device matching sensor type
        let targetDevice: DeviceDto | undefined;
        const normalizedType = sensorType.toLowerCase();

        // Check selected room first
        const selRoom = this.selectedRoom();
        if (selRoom) {
          targetDevice = devices.find(d =>
            (d.subAccountId === selRoom.id || (d.room && d.room.toLowerCase() === selRoom.name.toLowerCase())) &&
            (d.name.toLowerCase().includes(normalizedType) || (d.sensorType && d.sensorType.toLowerCase().includes(normalizedType)))
          );
        }

        // If not found in selected room (or no room selected), find any device of that type that has data
        if (!targetDevice) {
          const matchingDevices = devices.filter(d =>
            d.name.toLowerCase().includes(normalizedType) || (d.sensorType && d.sensorType.toLowerCase().includes(normalizedType))
          );

          // Sort matching devices: 
          // 1. Prioritize those with actual HISTORICAL readings in DB
          // 2. Prioritize those with LIVE stats in memory
          const sorted = [...matchingDevices].sort((a, b) => {
            const countA = a.readingCount || 0;
            const countB = b.readingCount || 0;
            if (countB !== countA) return countB - countA;

            const hasA = this.deviceStats.has(a.name) ? 1 : 0;
            const hasB = this.deviceStats.has(b.name) ? 1 : 0;
            return hasB - hasA;
          });

          targetDevice = sorted[0];
        }

        if (!targetDevice) {
          this.historyData.set([]);
          this.minVal.set(null);
          this.maxVal.set(null);
          this.avgVal.set(null);
          return;
        }


        // Fetch readings for this specific device
        this.api.getReadingsByDevice(targetDevice.name, hours).subscribe({
          next: (readings) => {
            const data = readings.map(r => ({
              value: r.value,
              timestamp: new Date(r.timestamp)
            })).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

            this.historyData.set(data);

            // Recalculate chart SVG paths immediately after data is set
            this._cachedHistoryPath = this.calculateHistoryPath();
            this._cachedHistoryGradientPath = this.calculateHistoryGradientPath();
            this.chartUpdateKey.set(Date.now());

            if (data.length > 0) {
              const values = data.map(d => d.value);
              this.minVal.set(Math.min(...values));
              this.maxVal.set(Math.max(...values));
              this.avgVal.set(values.reduce((a, b) => a + b, 0) / values.length);
            } else {
              this.minVal.set(null);
              this.maxVal.set(null);
              this.avgVal.set(null);
            }
          },
          error: (err) => {
            console.error('Failed to fetch device readings:', err);
            this.historyData.set([]);
            this.minVal.set(null);
            this.maxVal.set(null);
            this.avgVal.set(null);
          }
        });
      },
      error: (err) => {
        console.error('Failed to fetch devices:', err);
        this.historyData.set([]);
        this.minVal.set(null);
        this.maxVal.set(null);
        this.avgVal.set(null);
      }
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

    // For 1 week, show full date
    if (this.selectedTimeRange() === '1w') {
      const month = (time.getMonth() + 1).toString().padStart(2, '0');
      const day = time.getDate().toString().padStart(2, '0');
      return `${month}/${day}`;
    }

    // For 24h and 12h, show date + time
    if (this.selectedTimeRange() === '24h' || this.selectedTimeRange() === '12h') {
      const month = (time.getMonth() + 1).toString().padStart(2, '0');
      const day = time.getDate().toString().padStart(2, '0');
      const hours = time.getHours().toString().padStart(2, '0');
      const mins = time.getMinutes().toString().padStart(2, '0');
      return `${month}/${day} ${hours}:${mins}`;
    }

    // For shorter ranges (10m, 1h, 6h), show time only
    const hours = time.getHours().toString().padStart(2, '0');
    const mins = time.getMinutes().toString().padStart(2, '0');
    return `${hours}:${mins}`;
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

  getDeviceHumidityValue(deviceName: string): number {
    const stats = this.getDeviceStats(deviceName);
    return stats ? Math.round(stats.current) : 0;
  }

}

