import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardApiService, NotificationDto, EnergyStatsDto } from '../services/dashboard-api.service';
import { AuthService } from '../services/auth.service';
import { SmartSceneService } from '../core/services/smart-scene.service';
import { SmartScene, SceneTemplate, SceneTemplateType, CreateSmartSceneRequest, SmartSceneConfig, SceneTrigger, SceneAction } from '../core/models/smart-scene.model';
import { DeviceService, Device, DeviceType } from '../services/device.service';
import { RoleService, Role } from '../services/role.service';

interface RoomVM {
   name: string;
   imageUrl: string;
   deviceCount: number;
}

@Component({
   selector: 'app-scenes',
   standalone: true,
   imports: [FormsModule, CommonModule],
   templateUrl: './scenes.component.html',
   styleUrls: ['./scenes.component.css']
})
export class ScenesComponent implements OnInit {

   // Data from API
   templates: SceneTemplate[] = [];
   rooms: RoomVM[] = [];
   smartScenes: SmartScene[] = [];
   devices: Device[] = []; // All available devices

   // UI State
   activeTemplate: SceneTemplate | null = null;
   selectedRooms: RoomVM[] = [];

   // Wizard State
   wizardStep: number = 0; // 0=Template, 1=Rooms, 2=Sensors, 3=Actions, 4=Schedule, 5=Result
   wizardConfig: SmartSceneConfig = { roomNames: [], triggers: [], schedule: { cron: '', days: [], time: '' } };
   configSensors: { [room: string]: Device[] } = {}; // Available sensors per room for this template

   // Form Data
   customName: string = '';
   cronExpression: string = '';
   tempImage: string | null = null;
   selectedRoles: string[] = []; // New field for role selection

   // Available roles for selection
   availableRoles: Role[] = [];

   // UI Flags
   isLoading: boolean = false;
   toastMsg: string | null = null;
   toastType: 'success' | 'error' = 'success';

   // Asset Maps
   private roomImages: { [key: string]: string } = {
      'Kitchen': 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80',
      'Bathroom': 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80',
      'Garage': 'https://images.unsplash.com/photo-1486006920555-c77dcf18193c?auto=format&fit=crop&w=400&q=80',
      'Kids Room': 'https://images.unsplash.com/photo-1512918760530-772952e97271?auto=format&fit=crop&w=400&q=80',
      'Parent Bedroom': 'https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?auto=format&fit=crop&w=400&q=80',
      'Corridor': 'https://images.unsplash.com/photo-1517604931442-71053e683e12?auto=format&fit=crop&w=400&q=80',
      'Hall': 'https://images.unsplash.com/photo-1599281874238-0c30e1034fb2?auto=format&fit=crop&w=400&q=80'
   };

   constructor(
      private api: DashboardApiService,
      private smartSceneService: SmartSceneService,
      private deviceService: DeviceService,
      private roleService: RoleService,
      private auth: AuthService
   ) { }

   ngOnInit(): void {
      this.loadData();
   }

   loadData() {
      this.smartSceneService.getTemplates().subscribe(t => this.templates = t);
      this.roleService.getRoles().subscribe(roles => this.availableRoles = roles);
      this.refreshScenes();
      this.deviceService.getMyDevices().subscribe(devs => {
         this.devices = devs;
         // Debug log removed('[SCENES DEBUG] Loaded devices:', this.devices);
         // Debug log removed('[SCENES DEBUG] Devices with rooms:', this.devices.filter(d => d.room));
         this.processRooms();
      });
   }

   processRooms() {
      const roomMap = new Map<string, RoomVM>();

      this.devices.forEach(d => {
         if (d.room) {
            if (!roomMap.has(d.room)) {
               roomMap.set(d.room, {
                  name: d.room,
                  imageUrl: this.roomImages[d.room] || 'assets/foto/garage-new.jpg', // Fallback
                  deviceCount: 0
               });
            }
            roomMap.get(d.room)!.deviceCount++;
         }
      });

      this.rooms = Array.from(roomMap.values());

      // FALLBACK: If no rooms found from devices, use default list
      if (this.rooms.length === 0) {
         // Debug log removed('[SCENES DEBUG] No rooms found from devices, using fallback list');
         this.rooms = [
            { name: 'Kitchen', imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80', deviceCount: 0 },
            { name: 'Bathroom', imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80', deviceCount: 0 },
            { name: 'Garage', imageUrl: 'assets/foto/garage-new.jpg', deviceCount: 0 },
            { name: 'Kids Room', imageUrl: 'https://images.unsplash.com/photo-1512918760530-772952e97271?auto=format&fit=crop&w=400&q=80', deviceCount: 0 },
            { name: 'Parent Bedroom', imageUrl: 'https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?auto=format&fit=crop&w=400&q=80', deviceCount: 0 },
            { name: 'Corridor', imageUrl: 'https://images.unsplash.com/photo-1517604931442-71053e683e12?auto=format&fit=crop&w=400&q=80', deviceCount: 0 },
            { name: 'Hall', imageUrl: 'https://images.unsplash.com/photo-1599281874238-0c30e1034fb2?auto=format&fit=crop&w=400&q=80', deviceCount: 0 }
         ];
      } else {
         // Debug log removed('[SCENES DEBUG] Found rooms from devices:', this.rooms);
      }
   }

   refreshScenes() {
      this.smartSceneService.getAll().subscribe(scenes => {
         // Filter scenes based on user role permissions
         this.smartScenes = scenes.filter(scene => this.canViewScene(scene));
      });
   }

   canViewScene(scene: SmartScene): boolean {
      // If no role restrictions, everyone can see it
      if (!scene.allowedRoleIds || scene.allowedRoleIds.length === 0) {
         return true;
      }

      // Check if user's role is in allowed roles
      const userRole = this.auth.getUserRole();
      return scene.allowedRoleIds.includes(userRole || '');
   }

   // HELPERS
   getTemplateName(type: SceneTemplateType | number): string {
      const nameMap: { [key: number]: string } = {
         0: 'Good Morning', // GoodMorning
         1: 'Cinema Mode',  // CinemaMode
         2: 'Away Mode',    // Away
         3: 'Relax Mode',   // Relax
         4: 'Safety Mode',  // Safety
         5: 'Custom Scene'  // Custom
      };

      // Handle both enum values and numbers
      const typeNumber = typeof type === 'number' ? type : Number(type);
      return nameMap[typeNumber] || 'Custom Scene';
   }

   selectTemplate(t: SceneTemplate) {
      // Direct Select -> Start Wizard
      this.startWizard(t);
   }

   startWizard(t: SceneTemplate) {
      this.activeTemplate = t;
      this.selectedRooms = [];
      // Default to all roles initially
      this.selectedRoles = this.availableRoles.map(r => r.id);
      this.wizardConfig = { roomNames: [], triggers: [], schedule: { cron: '', days: [], time: '' } };
      this.customName = `${this.getTemplateName(t.type)} Routine`;
      this.cronExpression = '';
      this.tempImage = this.getTemplateImage(t.type);
      this.wizardStep = 1; // Go to Room Selection
   }

   nextStep() {
      if (this.wizardStep === 1) { // Rooms
         if (this.selectedRooms.length === 0) {
            this.showToast('Select at least one room', 'error');
            return;
         }
         this.prepareSensorStep();
         this.wizardStep = 2;
      } else if (this.wizardStep === 2) { // Sensors
         if (this.wizardConfig.triggers.length === 0) {
            this.showToast('Select at least one sensor', 'error');
            return;
         }
         this.wizardStep = 3; // Actions
      } else if (this.wizardStep === 3) { // Actions
         // Actions are auto-filled, user can edit. Proceeds.
         this.wizardStep = 4; // Role Selection
      } else if (this.wizardStep === 4) { // Role Selection
         if (this.selectedRoles.length === 0) {
            this.showToast('Select at least one role', 'error');
            return;
         }
         this.wizardStep = 5; // Schedule
      } else if (this.wizardStep === 5) { // Schedule
         this.wizardStep = 6; // Review
      }
   }

   prevStep() {
      if (this.wizardStep > 0) this.wizardStep--;
      if (this.wizardStep === 0) this.activeTemplate = null; // Exit wizard
   }

   prepareSensorStep() {
      this.configSensors = {};
      this.wizardConfig.triggers = []; // Reset triggers when entering step 2

      // Debug log removed('[SENSOR DEBUG] Selected rooms:', this.selectedRooms);
      // Debug log removed('[SENSOR DEBUG] All devices:', this.devices);

      this.selectedRooms.forEach(room => {
         // Get ALL devices in this room - NO FILTERING
         const roomDevices = this.devices.filter(d => d.room === room.name);
         // Debug log removed(`[SENSOR DEBUG]Devices in room "${room.name}": `, roomDevices);

         // Show ALL devices in the room (no template restriction)
         this.configSensors[room.name] = roomDevices;

         // Auto-Select ALL sensors
         this.configSensors[room.name].forEach(c => {
            if (!this.wizardConfig.triggers.some(t => t.room === room.name && t.sensorType === c.name)) {
               this.addTrigger(room.name, c);
            }
         });
      });

      // Debug log removed('[SENSOR DEBUG] Final configSensors:', this.configSensors);
      // Debug log removed('[SENSOR DEBUG] Final triggers:', this.wizardConfig.triggers);
   }

   addTrigger(room: string, device: Device) {
      const trigger: SceneTrigger = {
         room: room,
         sensorType: device.name,
         condition: 'DETECTED',
         actions: []
      };

      // Auto-generate actions for devices in this room
      const roomDevices = this.devices.filter(d => d.room === room);
      roomDevices.forEach(d => {
         // Don't create action for the trigger device itself
         if (d.id !== device.id) {
            const action = this.generateActionForDevice(room, d);
            if (action) {
               trigger.actions.push(action);
            }
         }
      });

      this.wizardConfig.triggers.push(trigger);
   }

   generateActionForDevice(room: string, device: Device): SceneAction | null {
      const nameLower = device.name.toLowerCase();

      // SET_STATE: Lights and Curtains
      if (nameLower.includes('light')) {
         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_STATE',
            targetState: 'ON',
            dimPercentage: 100
         };
      }

      if (nameLower.includes('curtain')) {
         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_STATE',
            targetState: 'ON', // ON = Open, OFF = Close
            dimPercentage: 100
         };
      }

      // SET_TEMPERATURE: Temperature sensors/controllers
      if (nameLower.includes('temp')) {
         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_TEMPERATURE',
            targetTemperature: 22,
            tempUnit: 'C'
         };
      }

      // NOTIFY: Alarm sensors (Motion, Smoke, CO2, Door, Water)
      if (nameLower.includes('motion') || nameLower.includes('smoke') ||
         nameLower.includes('co2') || nameLower.includes('door') ||
         nameLower.includes('water')) {
         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'NOTIFY',
            notificationMessage: `Alert: ${device.name} detected activity!`
         };
      }

      return null; // Unknown device type
   }

   removeTrigger(room: string, deviceName: string) {
      this.wizardConfig.triggers = this.wizardConfig.triggers.filter(t => !(t.room === room && t.sensorType === deviceName));
   }

   hasTrigger(room: string, deviceName: string): boolean {
      return this.wizardConfig.triggers.some(t => t.room === room && t.sensorType === deviceName);
   }

   getSensorIcon(name: string): string {
      if (name.includes('Motion')) return '🏃';
      if (name.includes('Temp')) return '🌡️';
      if (name.includes('Water')) return '💧';
      if (name.includes('Door')) return '🚪';
      if (name.includes('Light')) return '💡';
      if (name.includes('Smoke')) return '🔥';
      if (name.includes('CO2')) return '🌫️';
      if (name.includes('Curtain')) return '🪟';
      return '📡';
   }

   getActionIcon(action: SceneAction): string {
      switch (action.actionType) {
         case 'SET_STATE':
            if (action.deviceName.toLowerCase().includes('light')) {
               return action.targetState === 'ON' ? '💡' : (action.targetState === 'DIM' ? '🌙' : '🔌');
            }
            return '🪟'; // Curtain
         case 'SET_TEMPERATURE':
            return '🌡️';
         case 'NOTIFY':
            return '🔔';
         default:
            return '⚙️';
      }
   }


   selectRoom(r: RoomVM) {
      const idx = this.selectedRooms.findIndex(sr => sr.name === r.name);
      if (idx > -1) {
         this.selectedRooms.splice(idx, 1);
      } else {
         this.selectedRooms.push(r);
      }
   }

   isSelected(r: RoomVM): boolean {
      return this.selectedRooms.some(sr => sr.name === r.name);
   }

   // Role selection methods
   toggleRole(roleId: string) {
      const index = this.selectedRoles.indexOf(roleId);
      if (index > -1) {
         this.selectedRoles.splice(index, 1);
      } else {
         this.selectedRoles.push(roleId);
      }
   }

   isRoleSelected(roleId: string): boolean {
      return this.selectedRoles.includes(roleId);
   }

   // Visual Helpers
   getTemplateImage(type: any): string {
      // Return a nice background image for the template card
      switch (Number(type)) {
         case 0: // GoodMorning
            return 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=400&q=80';
         case 1: // CinemaMode
            return 'assets/scenes/cinema.jpg';
         case 2: // Away
            return 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=400&q=80';
         case 3: // Relax
            return 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80';
         case 4: // Safety
            return 'assets/scenes/safety.jpg';
         case 5: // Custom
            return 'assets/scenes/custom.jpg';
         default:
            return 'assets/scenes/custom.jpg';
      }
   }

   getTemplateIcon(type: any): string {
      const iconMap: { [key: number]: string } = {
         0: '☀️', // GoodMorning - Sunrise
         1: '🎬', // CinemaMode - Movie
         2: '🛡️', // Away - Security shield
         3: '🛋️', // Relax - Couch/comfort
         4: '🚨', // Safety - Alarm
         5: '⚙️'  // Custom - Settings gear
      };
      return iconMap[type] || '✨'; // Default sparkle icon
   }

   saveSmartScene() {
      if (!this.activeTemplate || this.selectedRooms.length === 0) return;
      this.isLoading = true;

      // Populate Config Object
      this.wizardConfig.roomNames = this.selectedRooms.map(r => r.name);
      this.wizardConfig.schedule = {
         cron: this.cronExpression,
         days: [], // TODO: Parse days from UI if implemented
         time: this.cronExpression // Placeholder
      };

      const req: CreateSmartSceneRequest = {
         name: this.customName,
         roomNames: this.selectedRooms.map(r => r.name),
         templateType: this.activeTemplate.type,
         cronExpression: this.cronExpression,
         imageUrl: this.tempImage || this.getTemplateImage(this.activeTemplate.type),
         description: this.activeTemplate.description,
         allowedRoleIds: this.selectedRoles, // Add role restrictions
         // Send Complex Config
         config: this.wizardConfig
      };

      this.smartSceneService.create(req).subscribe({
         next: () => {
            this.showToast('Scene created successfully!', 'success');
            this.activeTemplate = null;
            this.wizardStep = 0;
            this.refreshScenes();
            this.isLoading = false;
         },
         error: () => {
            this.showToast('Failed to create scene.', 'error');
            this.isLoading = false;
         }
      });
   }

   deleteScene(id: string) {
      if (!confirm('Delete this scene?')) return;
      this.smartSceneService.delete(id).subscribe(() => this.refreshScenes());
   }

   toggleScene(scene: SmartScene) {
      const newState = !scene.isEnabled;
      this.smartSceneService.toggle(scene.id, newState).subscribe({
         next: () => {
            scene.isEnabled = newState;
            this.showToast(`Scene ${newState ? 'Activated' : 'Deactivated'} `, 'success');
         },
         error: () => { /* Toggle failed */ }
      });
   }

   handleImageUpload(event: any) {
      const file = event.target.files[0];
      if (file) {
         const reader = new FileReader();
         reader.onload = (e: any) => {
            this.tempImage = e.target.result;
         };
         reader.readAsDataURL(file);
      }
   }

   showToast(msg: string, type: 'success' | 'error' = 'success') {
      this.toastMsg = msg;
      this.toastType = type;
      setTimeout(() => this.toastMsg = null, 3000);
   }

}
