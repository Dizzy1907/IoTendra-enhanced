// frontend/src/app/services/sensor-state.service.ts
import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, interval, Subscription } from 'rxjs';

export type SensorType =
  | 'TEMP'      // Sıcaklık
  | 'LIGHT'     // Işık
  | 'MOTION'    // Hareket
  | 'LEAK'      // Su kaçağı
  | 'SMOKE'     // Duman / CO2
  | 'CURTAIN';  // Perde

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SensorInstance {
  id: number;
  type: SensorType;
  name: string;
  roomName: string;
  unit: string;
  value: number;
  position: Vec3;
  active: boolean;
}

@Injectable({ providedIn: 'root' })
export class SensorStateService implements OnDestroy {
  private sensorsSubject = new BehaviorSubject<SensorInstance[]>([]);
  readonly sensors$ = this.sensorsSubject.asObservable();

  private placementTypeSubject = new BehaviorSubject<SensorType | null>(null);
  readonly placementType$ = this.placementTypeSubject.asObservable();

  private highlightedSensorIdSubject = new BehaviorSubject<number | null>(null);
  readonly highlightedSensorId$ = this.highlightedSensorIdSubject.asObservable();

  // Dashboard grafiği için akış
  private chartSubject = new BehaviorSubject<{
    timestamp: string;
    value: number;
    sensors: SensorInstance[];
  }>({
    timestamp: new Date().toLocaleTimeString(),
    value: 0,
    sensors: [],
  });
  readonly chartStream$ = this.chartSubject.asObservable();

  private nextId = 1;
  private tickSub: Subscription;

  constructor() {
    this.loadFromStorage();
    // 3 saniyede bir sahte değer güncelle
    this.tickSub = interval(3000).subscribe(() => this.tick());
  }

  // --- persistence ---

  private saveToStorage(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('iotendra_sensors', JSON.stringify(this.sensorsSubject.value));
      localStorage.setItem('iotendra_nextId', this.nextId.toString());
    }
  }

  private loadFromStorage(): void {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem('iotendra_sensors');
      const storedId = localStorage.getItem('iotendra_nextId');
      if (stored) {
        try {
          const sensors = JSON.parse(stored);
          this.sensorsSubject.next(sensors);
        } catch (e) {
          console.error('Failed to parse stored sensors', e);
        }
      }
      if (storedId) {
        this.nextId = parseInt(storedId, 10) || 1;
      }
    }
  }

  // --- actions ---

  removeSensor(id: number): void {
    const current = this.sensorsSubject.value;
    const updated = current.filter(s => s.id !== id);
    this.sensorsSubject.next(updated);
    this.saveToStorage();
  }

  ngOnDestroy(): void {
    this.tickSub.unsubscribe();
  }

  // --- state helpers ---

  setPlacementType(type: SensorType | null): void {
    this.placementTypeSubject.next(type);
  }

  getPlacementTypeSnapshot(): SensorType | null {
    return this.placementTypeSubject.value;
  }

  setHighlightedSensor(id: number | null): void {
    this.highlightedSensorIdSubject.next(id);
  }

  placeSensor(type: SensorType, position: Vec3, roomName: string): SensorInstance | null {
    const existing = this.sensorsSubject.value.find(
      (s) => s.roomName === roomName && s.type === type
    );

    if (existing) {
      console.warn(`Room "${roomName}" already has a sensor of type "${type}".`);
      return null;
    }

    const sensor: SensorInstance = {
      id: this.nextId++,
      type,
      name: `${this.getTypeLabel(type)} Sensör #${this.nextId}`,
      roomName,
      unit: this.getUnit(type),
      value: this.initialValue(type),
      position,
      active: true,
    };

    const list = [...this.sensorsSubject.value, sensor];
    this.sensorsSubject.next(list);
    this.saveToStorage();
    return sensor;
  }

  // --- fake real-time updates ---

  private tick(): void {
    const updated = this.sensorsSubject.value.map((s) => ({
      ...s,
      value: this.updateValue(s),
    }));

    this.sensorsSubject.next(updated);

    const avg =
      updated.length === 0
        ? 0
        : updated.reduce((acc, s) => acc + s.value, 0) / updated.length;

    this.chartSubject.next({
      timestamp: new Date().toLocaleTimeString(),
      value: avg,
      sensors: updated,
    });
  }

  private getTypeLabel(type: SensorType): string {
    switch (type) {
      case 'TEMP':
        return 'Sıcaklık';
      case 'LIGHT':
        return 'Işık';
      case 'MOTION':
        return 'Hareket';
      case 'LEAK':
        return 'Su Kaçağı';
      case 'SMOKE':
        return 'Duman / CO₂';
      case 'CURTAIN':
        return 'Perde';
      default:
        return 'Sensör';
    }
  }

  private getUnit(type: SensorType): string {
    switch (type) {
      case 'TEMP':
        return '°C';
      case 'LIGHT':
        return 'lx';
      case 'MOTION':
        return '%';
      case 'LEAK':
        return '%';
      case 'SMOKE':
        return 'ppm';
      case 'CURTAIN':
        return '%';
      default:
        return '';
    }
  }

  private initialValue(type: SensorType): number {
    switch (type) {
      case 'TEMP':
        return 22 + Math.random() * 3;
      case 'LIGHT':
        return 300 + Math.random() * 100;
      case 'MOTION':
        return 0;
      case 'LEAK':
        return 0;
      case 'SMOKE':
        return 10 + Math.random() * 10;
      case 'CURTAIN':
        return 0;
      default:
        return 0;
    }
  }

  private updateValue(sensor: SensorInstance): number {
    const noise = (range: number) => (Math.random() - 0.5) * range;

    switch (sensor.type) {
      case 'TEMP': {
        const v = sensor.value + noise(0.4);
        return Math.min(30, Math.max(18, v));
      }
      case 'LIGHT': {
        const v = sensor.value + noise(40);
        return Math.min(800, Math.max(50, v));
      }
      case 'MOTION': {
        const triggered = Math.random() < 0.2;
        return triggered ? 100 : 0;
      }
      case 'LEAK': {
        const leak = Math.random() < 0.05;
        if (sensor.value > 0) {
          return Math.max(0, sensor.value - 5);
        }
        return leak ? 100 : 0;
      }
      case 'SMOKE': {
        const alarm = Math.random() < 0.03;
        if (alarm) {
          return 120 + Math.random() * 40;
        }
        const v = sensor.value + noise(5);
        return Math.max(5, v);
      }
      case 'CURTAIN': {
        // ara ara perdeyi aç/kapat
        if (Math.random() < 0.02) {
          return sensor.value > 50 ? 0 : 100;
        }
        return sensor.value;
      }
      default:
        return sensor.value;
    }
  }
}
