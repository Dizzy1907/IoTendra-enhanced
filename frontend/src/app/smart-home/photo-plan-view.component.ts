import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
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
  imports: [CommonModule],
  templateUrl: './photo-plan-view.component.html',
  styleUrls: ['./photo-plan-view.component.css']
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

  toggleTheme() { this.themeService.toggleTheme(); }
  toggleMini() { this.miniCollapsed = !this.miniCollapsed; }

  onImageLoad() { this.imageLoaded = true; }
  onImageError(e: any) { e.target.src = 'assets/foto/foto_plan.jpeg'; }

  togglePlacement(type: SensorType) {
    this.sensorState.setPlacementType(this.placementType === type ? null : type);
  }

  onPlanClick(event: MouseEvent) {
    if (!this.placementType || !this.imageLoaded) {
      this.highlightedRoom = null;
      return;
    }
    const img = event.target as HTMLImageElement;
    const rect = img.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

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
      this.hoveredSensor = null;
    }
  }

  highlightRoom(roomName: string) {
    this.highlightedRoom = this.highlightedRoom === roomName ? null : roomName;
  }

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
    return lights.some(s => s.value > 0);
  }

  isRoomMotion(roomName: string): boolean {
    const motion = this.getRoomSensors(roomName).filter(s => s.type === 'MOTION');
    return motion.some(s => s.value > 50);
  }

  getRoomSensorCount(roomName: string): number {
    return this.getRoomSensors(roomName).length;
  }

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
