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
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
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

