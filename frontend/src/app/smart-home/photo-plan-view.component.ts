import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SensorStateService, SensorInstance, SensorType } from '../services/sensor-state.service';
import { ThemeService } from '../services/theme.service';
import { Subscription } from 'rxjs';

interface SensorPosition {
  id: number;
  x: number;
  y: number;
  sensor: SensorInstance;
}

interface RoomInfo {
  name: string;
  label: string;
  desc: string;
  image: string;
}

@Component({
  selector: 'app-photo-plan-view',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="content-root">
       <!-- INSTR HEADER (Optional, or integrate into scene) -->
       <div class="instr-bar">
          <span class="pill">Drag & Drop Sensors</span>
          <span class="pill">Click to Inspect</span>
       </div>

       <div class="tour-layout">
          
          <!-- LEFT: PLAN VIEW -->
          <div class="plan-wrapper glass" #planWrapper>
             
             <!-- IMAGE & SENSORS -->
             <div class="image-container">
                <img 
                  src="assets/models/foto_plan.jpeg" 
                  alt="House Plan" 
                  class="plan-image"
                  (click)="onPlanClick($event)"
                  (load)="onImageLoad()"
                  (error)="onImageError($event)">
                
                <!-- MARKERS -->
                <div class="sensors-overlay">
                    <div *ngFor="let sp of sensorPositions" 
                         class="sensor-marker"
                         [style.left.%]="sp.x" [style.top.%]="sp.y"
                         [class.highlighted]="highlightedSensorId === sp.id || (highlightedRoom && sp.sensor.roomName === highlightedRoom)"
                         (click)="onSensorClick(sp, $event)"
                         (mouseenter)="onSensorHover(sp.sensor, $event)"
                         (mouseleave)="onSensorLeave()">
                         
                         <div class="sensor-icon-container" [style.border-color]="getSensorColor(sp.sensor.type)">
                            <img [src]="getSensorIcon(sp.sensor.type)" class="s-icon">
                         </div>
                         <div class="sensor-pulse" [class.active]="sp.sensor.active"></div>
                    </div>
                </div>

                <!-- TOOLTIP -->
                <div *ngIf="hoveredSensor && tooltipPosition" class="sensor-tooltip glass" 
                     [style.left.px]="tooltipPosition.x" [style.top.px]="tooltipPosition.y">
                    <div class="tt-header">
                      <div class="tt-h">{{ hoveredSensor.name }}</div>
                      <button class="tt-del" (click)="deleteSensor(hoveredSensor.id, $event)">🗑️</button>
                    </div>
                    <div class="tt-v">{{ getSensorDisplayValue(hoveredSensor) }}</div>
                    <div class="tt-r">📍 {{ hoveredSensor.roomName }}</div>
                </div>
             </div>

             <!-- FLOATING CONTROLS -->
             <div class="sensor-dock glass">
                <button *ngFor="let t of sensorTypes" 
                        class="dock-btn" 
                        [class.active]="placementType === t.key"
                        (click)="togglePlacement(t.key)"
                        [style.--kc]="t.color">
                    <img [src]="t.icon" class="d-icon">
                    <span class="d-lbl">{{ t.label }}</span>
                </button>
             </div>

          </div>

          <!-- RIGHT: ROOM GALLERY -->
          <aside class="tour-side">
             <h3>Feature Rooms</h3>
             <div class="side-gallery">
                <div class="sg-card glass" 
                     *ngFor="let room of featureRooms"
                     (click)="highlightRoom(room.name)"
                     [class.active-room]="highlightedRoom === room.name">
                    <div class="sg-img" [style.background-image]="'url(' + room.image + ')'"></div>
                    <div class="sg-info">
                       <h4>{{ room.label }}</h4>
                       <span>{{ room.desc }}</span>
                       <div class="sg-stats">
                          <div class="stat-item" *ngIf="getRoomAvgTemp(room.name) as temp">
                             <span class="si-icon">🌡️</span> {{ temp | number:'1.0-1' }}°C
                          </div>
                          <div class="stat-item" *ngIf="isRoomLightOn(room.name)">
                             <span class="si-icon">💡</span> On
                          </div>
                       </div>
                    </div>
                </div>
             </div>
          </aside>

       </div>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap');
    
    :host { 
       display: block; width: 100%; height: 100%; position: relative;
    }
    
    .content-root { width: 100%; height: 100%; display: flex; flex-direction: column; padding: 20px; box-sizing: border-box; }

    /* INSTR */
    .instr-bar { display: flex; gap: 10px; margin-bottom: 10px; justify-content: flex-end; }
    .pill { font-size: 0.75rem; padding: 4px 12px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); border-radius: 99px; color: #fff; font-weight: 600; backdrop-filter: blur(4px); }

    /* LAYOUT */
    .tour-layout { display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden; }
    
    /* PLAN VIEW */
    .plan-wrapper { flex: 1; position: relative; border-radius: 24px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #000; box-shadow: 0 10px 30px -5px rgba(0,0,0,0.3); }
    .image-container { width: 100%; height: 100%; position: relative; }
    .plan-image { width: 100%; height: 100%; object-fit: contain; cursor: crosshair; }
    
    /* SENSORS */
    .sensors-overlay { position: absolute; inset: 0; pointer-events: none; }
    .sensor-marker { position: absolute; transform: translate(-50%, -50%); pointer-events: auto; cursor: pointer; z-index: 10; transition: all .3s cubic-bezier(0.34, 1.56, 0.64, 1); }
    .sensor-marker:hover { transform: translate(-50%, -50%) scale(1.2); }
    .sensor-marker.highlighted { z-index: 20; transform: translate(-50%, -50%) scale(1.3); }
    .sensor-marker.highlighted .sensor-icon-container { border-color: #38bdf8 !important; box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.4); }
    
    .sensor-icon-container { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.9); border: 2px solid #ccc; display: grid; place-items: center; box-shadow: 0 4px 10px rgba(0,0,0,0.2); transition: .2s; }
    .s-icon { width: 20px; height: 20px; object-fit: contain; }
    
    .sensor-pulse { position: absolute; top: 50%; left: 50%; width: 40px; height: 40px; border-radius: 50%; transform: translate(-50%, -50%); background: rgba(56, 189, 248, 0.4); z-index: -1; opacity: 0; pointer-events: none; }
    .sensor-pulse.active { animation: pulse 2s infinite; opacity: 1; }
    @keyframes pulse { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.6; } 100% { transform: translate(-50%, -50%) scale(2); opacity: 0; } }

    /* DOCK */
    .sensor-dock { position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; padding: 10px; border-radius: 20px; z-index: 20; background: rgba(15, 23, 42, 0.8); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.1); }
    .dock-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; background: rgba(255,255,255,0.1); border: 1px solid transparent; padding: 6px 12px; border-radius: 12px; min-width: 60px; cursor: pointer; transition: .2s; }
    .dock-btn:hover { background: rgba(255,255,255,0.2); transform: translateY(-3px); }
    .dock-btn.active { background: var(--kc); color: #fff; box-shadow: 0 4px 12px var(--kc); transform: translateY(-5px); }
    .d-icon { width: 24px; height: 24px; object-fit: contain; }
    .d-lbl { font-size: 0.7rem; font-weight: 600; color: #cbd5e1; }
    
    /* TOOLTIP */
    .sensor-tooltip { position: absolute; padding: 12px; transform: translate(-50%, -110%); min-width: 140px; pointer-events: none; z-index: 30; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: #fff; }
    .tt-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px; }
    .tt-h { font-weight: 700; color: #38bdf8; font-size: 0.9rem; }
    .tt-del { background: none; border: none; cursor: pointer; font-size: 1rem; padding: 0 0 0 8px; line-height: 1; pointer-events: auto; opacity: 0.7; transition: .2s; }
    .tt-del:hover { opacity: 1; transform: scale(1.1); }
    .tt-v { font-size: 1.1rem; font-weight: 600; color: #fff; }
    .tt-r { font-size: 0.75rem; color: #94a3b8; margin-top: 4px; }

    /* SIDE GALLERY */
    .tour-side { width: 280px; display: flex; flex-direction: column; gap: 16px; min-height: 0; }
    .tour-side h3 { margin: 0; font-size: 0.9rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; flex-shrink: 0; }
    
    .side-gallery { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px; }
    
    .sg-card { padding: 10px; transition: all .3s; cursor: pointer; border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; background: rgba(30, 41, 59, 0.4); }
    .sg-card:hover { transform: translateY(-2px); background: rgba(30, 41, 59, 0.8); border-color: rgba(56, 189, 248, 0.3); }
    .sg-card.active-room { border-color: #38bdf8; background: rgba(56, 189, 248, 0.1); }
    
    .sg-img { height: 100px; border-radius: 8px; background-size: cover; background-position: center; margin-bottom: 8px; }
    .sg-info h4 { margin: 0 0 2px; font-size: 1rem; font-weight: 700; color: #f1f5f9; }
    .sg-info span { font-size: 0.75rem; color: #94a3b8; display: block; margin-bottom: 6px; }
    
    .sg-stats { display: flex; gap: 8px; flex-wrap: wrap; }
    .stat-item { background: rgba(0,0,0,0.2); padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; color: #e2e8f0; display: flex; align-items: center; gap: 4px; }

    /* GLASS */
    .glass { backdrop-filter: blur(12px); }

    @media(max-width: 1000px) { .tour-layout { flex-direction: column; overflow: visible; } .tour-side { width: 100%; flexDirection: row; height: auto; } }
  `]
})
export class PhotoPlanViewComponent implements OnInit, OnDestroy {
  @ViewChild('planWrapper', { static: true }) planWrapper!: ElementRef<HTMLDivElement>;

  miniCollapsed = true;
  theme$ = this.themeService.theme$;

  sensorPositions: SensorPosition[] = [];
  placementType: SensorType | null = null;
  highlightedSensorId: number | null = null;
  highlightedRoom: string | null = null;
  hoveredSensor: SensorInstance | null = null;
  tooltipPosition: { x: number; y: number } | null = null;

  private subs = new Subscription();
  private imageLoaded = false;

  sensorTypes = [
    { key: 'TEMP' as SensorType, label: 'Sıcaklık', color: '#ed8936', icon: 'assets/models/Thermometer.png' },
    { key: 'LIGHT' as SensorType, label: 'Işık', color: '#ecc94b', icon: 'assets/models/Light.png' },
    { key: 'MOTION' as SensorType, label: 'Hareket', color: '#48bb78', icon: 'assets/models/Motion Sensor.png' },
    { key: 'LEAK' as SensorType, label: 'Su Kaçağı', color: '#4299e1', icon: 'assets/models/Water Leak Sensor.png' },
    { key: 'SMOKE' as SensorType, label: 'Duman', color: '#f56565', icon: 'assets/models/Global Warming.png' },
    { key: 'CURTAIN' as SensorType, label: 'Perde', color: '#9f7aea', icon: 'assets/models/blinds.png' }
  ];

  featureRooms: RoomInfo[] = [
    { name: 'Otopark', label: 'Otopark', desc: 'Araç & Kapı Kontrol', image: 'https://images.unsplash.com/photo-1486006920555-c77dcf18193c?auto=format&fit=crop&w=400&q=80' },
    { name: 'Salon', label: 'Salon', desc: 'Misafir & Etkinlik', image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80' },
    { name: 'Oturma Odası', label: 'Oturma Odası', desc: 'Günlük Yaşam', image: 'https://images.unsplash.com/photo-1595526051245-4506e0005bd0?auto=format&fit=crop&w=400&q=80' },
    { name: 'Mutfak', label: 'Mutfak', desc: 'Yemek & Hazırlık', image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80' },
    { name: 'Yatak Odası', label: 'Yatak Odası', desc: 'Dinlenme & Konfor', image: 'https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?auto=format&fit=crop&w=400&q=80' },
    { name: 'Çocuk Odası', label: 'Çocuk Odası', desc: 'Oyun & Güvenlik', image: 'https://images.unsplash.com/photo-1758790015866-eca4eead1900?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTZ8fCVDMyVBN29jdWslMjBvZGFzJUM0JUIxfGVufDB8fDB8fHww' },
    { name: 'Banyo', label: 'Banyo', desc: 'Hijyen & Bakım', image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80' },
    { name: 'Koridor', label: 'Koridor', desc: 'Geçiş Alanı', image: 'https://images.unsplash.com/photo-1599281874238-0c30e1034fb2?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTB8fGtvcmlkb3J8ZW58MHx8MHx8fDA%3D' }
  ];

  constructor(
    private sensorState: SensorStateService,
    private themeService: ThemeService
  ) { }

  ngOnInit(): void {
    this.subs.add(this.sensorState.sensors$.subscribe(s => this.updateSensorPositions(s)));
    this.subs.add(this.sensorState.placementType$.subscribe(t => this.placementType = t));
    this.subs.add(this.sensorState.highlightedSensorId$.subscribe(id => this.highlightedSensorId = id));
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  // UI Toggles
  toggleTheme() { this.themeService.toggleTheme(); }
  toggleMini() { this.miniCollapsed = !this.miniCollapsed; }

  // Logic
  onImageLoad() { this.imageLoaded = true; }
  onImageError(e: any) { e.target.src = 'assets/foto/foto_plan.jpeg'; }

  togglePlacement(type: SensorType) {
    this.sensorState.setPlacementType(this.placementType === type ? null : type);
  }

  onPlanClick(event: MouseEvent) {
    if (!this.placementType || !this.imageLoaded) {
      // Clear room highlight on click empty space
      this.highlightedRoom = null;
      return;
    }
    const img = event.target as HTMLImageElement;
    const rect = img.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    // Simple room detection logic
    let room = 'Genel Alan';
    if (x < 30 && y < 50) room = 'Oturma Odası';
    else if (x > 70 && y < 50) room = 'Mutfak';
    else if (x < 50 && y > 60) room = 'Yatak Odası';
    else if (x > 50 && y > 60) room = 'Banyo';
    else if (x >= 30 && x <= 70 && y >= 45 && y <= 65) room = 'Koridor';

    if (room === 'Genel Alan') {
      alert('Sensör sadece odaların içine yerleştirilebilir!');
      return;
    }

    const result = this.sensorState.placeSensor(this.placementType, { x: x, y: y, z: 0 }, room);
    if (result) {
      this.sensorState.setPlacementType(null);
    } else {
      alert('Bu odada bu sensörden zaten var!');
    }
  }

  onSensorClick(sp: SensorPosition, e: MouseEvent) {
    e.stopPropagation();
    this.sensorState.setHighlightedSensor(sp.id);
  }

  onSensorHover(sensor: SensorInstance, e: MouseEvent) {
    this.hoveredSensor = sensor;
    this.updateTooltip(e);
  }

  onSensorLeave() {
    this.hoveredSensor = null;
    this.tooltipPosition = null;
  }

  deleteSensor(id: number, e: MouseEvent) {
    e.stopPropagation();
    if (confirm('Bu sensörü silmek istediğinize emin misiniz?')) {
      this.sensorState.removeSensor(id);
      this.hoveredSensor = null; // Close tooltip
    }
  }

  highlightRoom(roomName: string) {
    this.highlightedRoom = this.highlightedRoom === roomName ? null : roomName;
  }

  // --- ROOM STATS ---

  getRoomSensors(roomName: string): SensorInstance[] {
    return this.sensorPositions.map(sp => sp.sensor).filter(s => s.roomName === roomName);
  }

  getRoomAvgTemp(roomName: string): number | null {
    const temps = this.getRoomSensors(roomName).filter(s => s.type === 'TEMP');
    if (temps.length === 0) return null;
    const sum = temps.reduce((acc, s) => acc + s.value, 0);
    return sum / temps.length;
  }

  isRoomLightOn(roomName: string): boolean {
    const lights = this.getRoomSensors(roomName).filter(s => s.type === 'LIGHT');
    return lights.some(s => s.value > 0); // Assuming 0 is off
  }

  isRoomMotion(roomName: string): boolean {
    const motion = this.getRoomSensors(roomName).filter(s => s.type === 'MOTION');
    return motion.some(s => s.value > 50);
  }

  getRoomSensorCount(roomName: string): number {
    return this.getRoomSensors(roomName).length;
  }

  // Helpers
  private updateTooltip(e: MouseEvent) {
    if (!this.planWrapper) return;
    const rect = this.planWrapper.nativeElement.getBoundingClientRect();
    this.tooltipPosition = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private updateSensorPositions(sensors: SensorInstance[]) {
    this.sensorPositions = sensors.map(s => ({
      id: s.id, x: s.position.x, y: s.position.y, sensor: s
    }));
  }

  getSensorColor(type: SensorType) { return this.sensorTypes.find(t => t.key === type)?.color || '#ccc'; }
  getSensorIcon(type: SensorType) { return this.sensorTypes.find(t => t.key === type)?.icon || 'assets/models/Light.png'; }

  getSensorDisplayValue(s: SensorInstance): string {
    if (s.type === 'MOTION') return s.value > 50 ? 'Hareket Var' : 'Yok';
    if (s.type === 'LEAK') return s.value > 50 ? 'Kaçak!' : 'Kuru';
    if (s.type === 'SMOKE') return s.value > 70 ? 'DUMAN!' : 'Temiz';
    if (s.type === 'CURTAIN') return s.value > 50 ? 'Açık' : 'Kapalı';
    return `${s.value.toFixed(1)} ${s.unit}`;
  }
}