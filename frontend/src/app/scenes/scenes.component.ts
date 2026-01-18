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
   wizardStep: number = 0; // 0=Template, 1=Rooms, 2=Actions, 3=Roles, 4=Schedule, 5=Result
   wizardConfig: SmartSceneConfig = { roomNames: [], triggers: [], schedule: { cron: '', days: [], time: '' } };
   configSensors: { [room: string]: Device[] } = {}; // DEPRECATED: Will be removed
   editingSceneId: string | null = null; // Track if we're editing an existing scene

   // Form Data
   customName: string = '';
   cronExpression: string = '';
   tempImage: string | null = null;
   selectedRoles: string[] = []; // New field for role selection

   // Time Picker for Schedule
   scheduleHour: string = '';
   scheduleMinute: string = '';
   hours: number[] = Array.from({ length: 24 }, (_, i) => i);
   minutes: number[] = Array.from({ length: 60 }, (_, i) => i);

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
         console.log('[SCENE DEBUG] All scenes from backend:', scenes);
         // Filter scenes based on user role permissions
         this.smartScenes = scenes.filter(scene => this.canViewScene(scene));
         console.log('[SCENE DEBUG] Filtered scenes:', this.smartScenes);
      });
   }

   canViewScene(scene: SmartScene): boolean {
      // If no role restrictions, everyone can see it
      if (!scene.allowedRoleIds || scene.allowedRoleIds.length === 0) {
         console.log('[SCENE DEBUG] No role restrictions for scene:', scene.name);
         return true;
      }

      // Get user's role name
      const userRoleName = this.auth.getUserRole();
      console.log('[SCENE DEBUG] User role name:', userRoleName);
      console.log('[SCENE DEBUG] Available roles:', this.availableRoles);
      console.log('[SCENE DEBUG] Scene allowed role IDs:', scene.allowedRoleIds);

      if (!userRoleName) return false;

      // Find the role ID from the role name
      const userRole = this.availableRoles.find(r => r.name === userRoleName);
      console.log('[SCENE DEBUG] Found user role:', userRole);

      if (!userRole) return false;

      // Check if user's role ID is in allowed roles
      const canView = scene.allowedRoleIds.includes(userRole.id);
      console.log('[SCENE DEBUG] Can view scene?', canView);
      return canView;
   }

   // HELPERS
   getTemplateName(type: SceneTemplateType | number): string {
      const nameMap: { [key: number]: string } = {
         0: 'Good Morning', // GoodMorning
         1: 'Cinema Mode',  // CinemaMode
         2: 'Away Mode',    // Away
         3: 'Relax Mode',   // Relax
         4: 'Custom Scene'  // Custom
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

      // Pre-select default rooms based on template type
      this.selectedRooms = this.getDefaultRoomsForTemplate(t.type);

      // Default to all roles initially
      this.selectedRoles = this.availableRoles.map(r => r.id);
      this.wizardConfig = { roomNames: [], triggers: [], schedule: { cron: '', days: [], time: '' } };
      this.customName = `${this.getTemplateName(t.type)} Routine`;

      // Pre-configure schedule for specific templates
      const templateType = typeof t.type === 'number' ? t.type : Number(t.type);
      if (templateType === 0) {
         // Good Morning: 8:00 AM daily
         this.scheduleHour = '8';
         this.scheduleMinute = '0';
      } else {
         this.scheduleHour = '';
         this.scheduleMinute = '';
      }

      this.tempImage = this.getTemplateImage(t.type);
      this.wizardStep = 1; // Go to Room Selection
   }

   getDefaultRoomsForTemplate(templateType: SceneTemplateType | number): RoomVM[] {
      const typeNumber = typeof templateType === 'number' ? templateType : Number(templateType);
      const defaultRoomNames: string[] = [];

      switch (typeNumber) {
         case 0: // GoodMorning - Kitchen, Parent Bedroom, Kids Room
            defaultRoomNames.push('Kitchen', 'Parent Bedroom', 'Kids Room');
            break;
         case 1: // CinemaMode - Kids Room
            defaultRoomNames.push('Kids Room');
            break;
         case 2: // Away - All rooms
            return this.rooms; // Select all rooms
         case 3: // Relax - Parent Bedroom
            defaultRoomNames.push('Parent Bedroom');
            break;
         default: // Custom or unknown - no pre-selection
            return [];
      }

      // Filter rooms that match the default room names
      return this.rooms.filter(room =>
         defaultRoomNames.some(name => room.name.toLowerCase() === name.toLowerCase())
      );
   }

   nextStep() {
      if (this.wizardStep === 1) { // Rooms
         if (this.selectedRooms.length === 0) {
            this.showToast('Select at least one room', 'error');
            return;
         }
         this.prepareActionsStep(); // NEW: Skip sensors, go directly to actions
         this.wizardStep = 2; // Go to Actions
      } else if (this.wizardStep === 2) { // Actions
         if (this.wizardConfig.triggers.length === 0 || this.wizardConfig.triggers[0]?.actions.length === 0) {
            this.showToast('No actions configured', 'error');
            return;
         }
         this.wizardStep = 3; // Roles
      } else if (this.wizardStep === 3) { // Roles
         if (this.selectedRoles.length === 0) {
            this.showToast('Select at least one role', 'error');
            return;
         }
         this.wizardStep = 4; // Schedule
      } else if (this.wizardStep === 4) { // Schedule
         this.convertTimeToCron();
         this.saveSmartScene();
      }
   }

   prevStep() {
      if (this.wizardStep > 0) this.wizardStep--;
      if (this.wizardStep === 0) this.resetWizard(); // Exit wizard
   }

   prepareActionsStep() {
      // Create a single trigger for "Scene Activation"
      this.wizardConfig.triggers = [];

      // Get all controllable devices in selected rooms
      const allDevices: Device[] = [];
      this.selectedRooms.forEach(room => {
         const roomDevices = this.devices.filter(d => d.room === room.name);
         const filteredDevices = this.filterDevicesForTemplate(roomDevices, room.name);
         allDevices.push(...filteredDevices);
      });

      console.log('[PREPARE ACTIONS] All devices for scene:', allDevices);

      // Create actions for all devices
      const actions: SceneAction[] = allDevices
         .filter(d => d.room && d.name) // Ensure device has room AND name
         .map(d => {
            const action = this.generateActionForDevice(d.room!, d);
            if (action && d.name) {
               action.deviceName = d.name; // Force set deviceName
               console.log('[PREPARE ACTIONS] Created action for device:', d.name, 'Action:', action);
            } else {
               console.error('[PREPARE ACTIONS] Failed to create action for device:', d);
            }
            return action;
         })
         .filter(a => a !== null && a.deviceName) as SceneAction[]; // Filter out actions without deviceName

      console.log('[PREPARE ACTIONS] Final actions:', actions);

      // Create a single "manual/scheduled" trigger with all actions
      const trigger: SceneTrigger = {
         room: 'Scene',
         sensorType: 'Manual/Scheduled Activation',
         condition: 'ACTIVATED',
         actions: actions
      };

      this.wizardConfig.triggers.push(trigger);
   }

   convertTimeToCron() {
      if (this.scheduleHour !== '' && this.scheduleMinute !== '') {
         this.cronExpression = `${this.scheduleMinute} ${this.scheduleHour} * * *`;
      } else {
         this.cronExpression = ''; // Manual only
      }
   }

   getReadableTime(cronExpression: string): string {
      if (!cronExpression) return 'Manual only';

      const parts = cronExpression.split(' ');
      if (parts.length < 2) return cronExpression;

      const minute = parts[0].padStart(2, '0');
      const hour = parts[1].padStart(2, '0');

      return `${hour}:${minute}`;
   }

   getDevicesForRoom(roomName: string): Device[] {
      // Return ALL devices for this room (no filtering)
      return this.devices.filter(d => d.room === roomName);
   }

   isDeviceSelected(deviceId: string): boolean {
      if (this.wizardConfig.triggers.length === 0) return false;
      return this.wizardConfig.triggers[0].actions.some(a => a.deviceId === deviceId);
   }

   toggleDevice(device: Device) {
      if (this.wizardConfig.triggers.length === 0) {
         this.wizardConfig.triggers.push({
            room: 'Scene',
            sensorType: 'Manual/Scheduled Activation',
            condition: 'ACTIVATED',
            actions: []
         });
      }

      const trigger = this.wizardConfig.triggers[0];
      const index = trigger.actions.findIndex(a => a.deviceId === device.id);

      if (index > -1) {
         // Remove device
         trigger.actions.splice(index, 1);
      } else {
         // Add device with proper deviceName
         const action = this.generateActionForDevice(device.room!, device);
         if (action) {
            // Ensure deviceName is set
            action.deviceName = device.name;
            trigger.actions.push(action);
         }
      }
   }

   getDeviceAction(deviceId: string): SceneAction {
      if (this.wizardConfig.triggers.length > 0) {
         const action = this.wizardConfig.triggers[0].actions.find(a => a.deviceId === deviceId);
         if (action) return action;
      }
      // Return default action if not found
      return { room: '', deviceId: '', deviceName: '', actionType: 'SET_STATE', targetState: 'ON' };
   }

   getDeviceIcon(deviceName: string): string {
      const name = deviceName.toLowerCase();
      if (name.includes('light')) return '💡';
      if (name.includes('curtain')) return '🪟';
      if (name.includes('window')) return '🪟';
      if (name.includes('door')) return '🚪';
      if (name.includes('temp')) return '🌡️';
      return '📱';
   }

   filterDevicesForTemplate(devices: Device[], roomName: string): Device[] {
      if (!this.activeTemplate) return devices;

      const templateType = typeof this.activeTemplate.type === 'number' ?
         this.activeTemplate.type : Number(this.activeTemplate.type);

      switch (templateType) {
         case 0: // GoodMorning - Only curtains
            return devices.filter(d => d.name.toLowerCase().includes('curtain'));

         case 1: // CinemaMode - Curtains and lights
            return devices.filter(d =>
               d.name.toLowerCase().includes('curtain') ||
               d.name.toLowerCase().includes('light')
            );

         case 2: // Away - All controllable devices (lights, windows, doors, curtains)
            return devices.filter(d => {
               const name = d.name.toLowerCase();
               return name.includes('light') || name.includes('window') ||
                  name.includes('door') || name.includes('curtain');
            });

         case 3: // Relax - Specific Parent Bedroom devices
            if (roomName === 'Parent Bedroom') {
               return devices.filter(d => {
                  const name = d.name.toLowerCase();
                  // Left window, ceiling lights, night light, door, curtain
                  return (name.includes('window') && name.includes('left')) ||
                     (name.includes('light') && name.includes('ceiling')) ||
                     (name.includes('light') && name.includes('night')) ||
                     name.includes('door') ||
                     name.includes('curtain');
               });
            }
            return [];

         default: // Custom - show all
            return devices;
      }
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

      // Get template type for conditional logic
      const templateType = this.activeTemplate ?
         (typeof this.activeTemplate.type === 'number' ? this.activeTemplate.type : Number(this.activeTemplate.type)) : -1;

      // SET_STATE: Lights and Curtains
      if (nameLower.includes('light')) {
         let targetState: 'ON' | 'OFF' = 'ON';

         // Template-specific defaults
         if (templateType === 1 || templateType === 2) {
            // Cinema Mode or Away Mode: turn lights OFF
            targetState = 'OFF';
         } else if (templateType === 3 && room === 'Parent Bedroom') {
            // Relax Mode: ceiling lights OFF, night light ON
            if (nameLower.includes('ceiling')) {
               targetState = 'OFF';
            } else if (nameLower.includes('night')) {
               targetState = 'ON';
            }
         }

         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_STATE',
            targetState: targetState,
            dimPercentage: 100
         };
      }

      if (nameLower.includes('curtain')) {
         let targetState: 'ON' | 'OFF' = 'ON'; // Default: OPEN

         // Template-specific defaults
         if (templateType === 0) {
            // Good Morning: open curtains
            targetState = 'ON';
         } else if (templateType === 1 || templateType === 2) {
            // Cinema Mode or Away Mode: close curtains
            targetState = 'OFF';
         } else if (templateType === 3) {
            // Relax Mode: open curtain
            targetState = 'ON';
         }

         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_STATE',
            targetState: targetState,
            dimPercentage: 100
         };
      }

      // Windows and Doors
      if (nameLower.includes('window') || nameLower.includes('door')) {
         let targetState: 'ON' | 'OFF' = 'OFF'; // Default: CLOSE

         if (templateType === 2) {
            // Away Mode: close windows and doors
            targetState = 'OFF';
         } else if (templateType === 3 && room === 'Parent Bedroom') {
            // Relax Mode: open left window, close door
            if (nameLower.includes('window') && nameLower.includes('left')) {
               targetState = 'ON'; // OPEN
            } else if (nameLower.includes('door')) {
               targetState = 'OFF'; // CLOSE
            }
         }

         return {
            room: room,
            deviceId: device.id,
            deviceName: device.name,
            actionType: 'SET_STATE',
            targetState: targetState,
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

      // NOTIFY: Alarm sensors (Motion, Smoke, CO2, Water)
      if (nameLower.includes('motion') || nameLower.includes('smoke') ||
         nameLower.includes('co2') || nameLower.includes('water')) {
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
      // Check if this is Admin role - prevent deselection
      const role = this.availableRoles.find(r => r.id === roleId);
      if (role && role.name.toLowerCase() === 'admin') {
         // Admin must always be selected
         if (!this.selectedRoles.includes(roleId)) {
            this.selectedRoles.push(roleId);
         }
         return; // Do not allow deselection
      }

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

   isRoleDisabled(roleId: string): boolean {
      // Admin role is always selected and cannot be disabled
      const role = this.availableRoles.find(r => r.id === roleId);
      return role ? role.name.toLowerCase() === 'admin' : false;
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
         case 4: // Custom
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
         4: '⚙️'  // Custom - Settings gear
      };
      return iconMap[type] || '✨'; // Default sparkle icon
   }

   saveSmartScene() {
      if (!this.activeTemplate || this.selectedRooms.length === 0) {
         return;
      }
      this.isLoading = true;

      // Populate Config Object
      this.wizardConfig.roomNames = this.selectedRooms.map(r => r.name);
      this.wizardConfig.schedule = {
         cron: this.cronExpression,
         days: [],
         time: this.cronExpression
      };

      const req: CreateSmartSceneRequest = {
         name: this.customName,
         roomNames: this.selectedRooms.map(r => r.name),
         templateType: this.activeTemplate.type,
         cronExpression: this.cronExpression,
         imageUrl: this.tempImage || this.getTemplateImage(this.activeTemplate.type),
         description: this.activeTemplate.description,
         allowedRoleIds: this.selectedRoles,
         config: this.wizardConfig
      };

      // Check if we're editing or creating
      if (this.editingSceneId) {
         // Update existing scene
         const updateReq: any = {
            name: req.name,
            description: req.description,
            imageUrl: req.imageUrl,
            cronExpression: req.cronExpression,
            isEnabled: true,
            config: req.config,
            allowedRoleIds: req.allowedRoleIds
         };
         this.smartSceneService.update(this.editingSceneId, updateReq).subscribe({
            next: () => {
               this.showToast('Scene updated successfully!', 'success');
               this.resetWizard();
               this.refreshScenes();
               this.isLoading = false;
            },
            error: () => {
               this.showToast('Failed to update scene.', 'error');
               this.isLoading = false;
            }
         });
      } else {
         // Create new scene
         this.smartSceneService.create(req).subscribe({
            next: () => {
               this.showToast('Scene created successfully!', 'success');
               this.resetWizard();
               this.refreshScenes();
               this.isLoading = false;
            },
            error: () => {
               this.showToast('Failed to create scene.', 'error');
               this.isLoading = false;
            }
         });
      }
   }

   resetWizard() {
      this.activeTemplate = null;
      this.editingSceneId = null;
      this.wizardStep = 0;
      this.selectedRooms = [];
      this.selectedRoles = [];
      this.customName = '';
      this.tempImage = null;
      this.scheduleHour = '';
      this.scheduleMinute = '';
      this.cronExpression = '';
      this.wizardConfig = { roomNames: [], triggers: [], schedule: { cron: '', days: [], time: '' } };
   }

   deleteScene(id: string) {
      if (!confirm('Delete this scene?')) return;
      this.smartSceneService.delete(id).subscribe(() => this.refreshScenes());
   }

   editScene(scene: SmartScene) {
      console.log('[EDIT] Scene data:', scene);
      const template = this.templates.find(t => t.type === scene.templateType);
      if (!template) return;

      // Set editing mode
      this.editingSceneId = scene.id;
      this.activeTemplate = template;
      this.customName = scene.name;
      this.tempImage = scene.imageUrl || null;
      this.selectedRoles = scene.allowedRoleIds || [];
      
      // Parse schedule
      if (scene.cronExpression) {
         const parts = scene.cronExpression.split(' ');
         this.scheduleMinute = parts[0] || '';
         this.scheduleHour = parts[1] || '';
         this.cronExpression = scene.cronExpression;
      } else {
         this.scheduleMinute = '';
         this.scheduleHour = '';
         this.cronExpression = '';
      }

      // Parse ConfigJson to restore selections
      const sceneAny = scene as any;
      console.log('[EDIT] ConfigJson:', sceneAny.configJson);
      
      if (sceneAny.configJson && sceneAny.configJson !== '{}') {
         try {
            const config = JSON.parse(sceneAny.configJson);
            console.log('[EDIT] Parsed config:', config);
            
            // Convert PascalCase to camelCase for compatibility
            this.wizardConfig = {
               roomNames: config.RoomNames || config.roomNames || [],
               triggers: (config.Triggers || config.triggers || []).map((t: any) => ({
                  room: t.Room || t.room,
                  sensorType: t.SensorType || t.sensorType,
                  condition: t.Condition || t.condition,
                  threshold: t.Threshold || t.threshold,
                  actions: (t.Actions || t.actions || []).map((a: any) => ({
                     room: a.Room || a.room,
                     deviceId: a.DeviceId || a.deviceId,
                     deviceName: a.DeviceName || a.deviceName,
                     actionType: a.ActionType || a.actionType,
                     targetState: a.TargetState || a.targetState,
                     dimPercentage: a.DimPercentage || a.dimPercentage,
                     targetTemperature: a.TargetTemperature || a.targetTemperature,
                     tempUnit: a.TempUnit || a.tempUnit,
                     notificationMessage: a.NotificationMessage || a.notificationMessage
                  }))
               })),
               schedule: {
                  cron: config.Schedule?.Cron || config.schedule?.cron || '',
                  days: config.Schedule?.Days || config.schedule?.days || [],
                  time: config.Schedule?.Time || config.schedule?.time || ''
               }
            };
            
            // Restore selected rooms from config
            if (this.wizardConfig.roomNames && this.wizardConfig.roomNames.length > 0) {
               console.log('[EDIT] Restoring rooms:', this.wizardConfig.roomNames);
               this.selectedRooms = this.rooms.filter(r => this.wizardConfig.roomNames.includes(r.name));
               console.log('[EDIT] Selected rooms:', this.selectedRooms);
            } else {
               this.selectedRooms = scene.roomName ? this.rooms.filter(r => r.name === scene.roomName) : [];
            }
         } catch (e) {
            console.error('[EDIT] Failed to parse configJson:', e);
            this.selectedRooms = scene.roomName ? this.rooms.filter(r => r.name === scene.roomName) : [];
            this.prepareActionsStep();
         }
      } else {
         console.log('[EDIT] No config, using roomName:', scene.roomName);
         this.selectedRooms = scene.roomName ? this.rooms.filter(r => r.name === scene.roomName) : [];
         this.prepareActionsStep();
      }
      
      console.log('[EDIT] Final selected rooms:', this.selectedRooms);
      this.wizardStep = 1;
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
