import { Component, EventEmitter, Input, Output, OnInit, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutomationRule, RulesService, RuleDevice, RuleType, Operator, NotificationMethod } from '../../../services/rules.service';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-rule-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rule-form.component.html',
  styleUrls: ['./rule-form.component.css']
})
export class RuleFormComponent implements OnInit, OnChanges {
  @Input() rule: AutomationRule | null = null;
  @Output() save = new EventEmitter<AutomationRule>();
  @Output() cancel = new EventEmitter<void>();

  // Available options
  devices: RuleDevice[] = [];

  ruleTypes: { value: RuleType; label: string; description: string; icon: string }[] = [
    { value: 'threshold', label: 'Value Limit', description: 'When sensor value crosses a limit', icon: '📊' },
    { value: 'no_data', label: 'Device Offline', description: 'When device stops responding', icon: '📡' },
    { value: 'spike', label: 'Sudden Change', description: 'When value changes quickly', icon: '⚡' }
  ];

  operators: { value: Operator; label: string }[] = [
    { value: '>', label: 'Greater than (>)' },
    { value: '<', label: 'Less than (<)' },
    { value: '=', label: 'Equals (=)' },
    { value: '>=', label: 'Greater or equal (≥)' },
    { value: '<=', label: 'Less or equal (≤)' }
  ];

  actions: { value: string; label: string; icon: string }[] = [
    { value: 'notify', label: 'Send Notification', icon: '🔔' },
    { value: 'turn_on', label: 'Turn On Device', icon: '💡' },
    { value: 'turn_off', label: 'Turn Off Device', icon: '🔌' }
  ];

  notificationOptions: { value: NotificationMethod; label: string; icon: string }[] = [
    { value: 'web', label: 'Web Notification', icon: '🌐' },
    { value: 'email', label: 'Email', icon: '📧' },
    { value: 'sms', label: 'SMS', icon: '📱' }
  ];

  // Form data
  formData = {
    name: '',
    sensorType: '', // NEW: Sensor type filter
    triggerDevice: '',
    ruleType: 'threshold' as RuleType,
    operator: '>' as Operator,
    threshold: 25,
    actions: ['notify'] as string[],
    action: 'notify',
    actionDevice: 'System',
    actionDevices: {
      turn_on: '',
      turn_off: ''
    },
    notificationMethods: ['web'] as NotificationMethod[],
    isActive: true
  };

  sensorTypes = [
    { value: 'Motion', label: 'Motion Sensor', icon: '🚶', hasValue: false },
    { value: 'Temperature', label: 'Temperature Sensor', icon: '🌡️', hasValue: true },
    { value: 'Humidity', label: 'Humidity Sensor', icon: '💧', hasValue: true },
    { value: 'Light', label: 'Light Sensor', icon: '💡', hasValue: true },
    { value: 'Smoke', label: 'Smoke Detector', icon: '🔥', hasValue: false },
    { value: 'CO2', label: 'CO2 Sensor', icon: '🌫️', hasValue: true },
    { value: 'WaterLeak', label: 'Water Leak Sensor', icon: '💦', hasValue: false },
    { value: 'Door', label: 'Door Sensor', icon: '🚪', hasValue: false }
  ];

  constructor(private rulesService: RulesService, private authService: AuthService) { }

  ngOnInit() {
    this.loadDevices();
  }

  ngOnChanges() {
    if (this.rule) {
      // Parse existing rule into form data
      const action = this.rule.action || 'notify';
      
      this.formData = {
        name: this.rule.name || '',
        sensorType: '',
        triggerDevice: this.rule.triggerDevice || '',
        ruleType: this.parseRuleType(this.rule.condition),
        operator: this.parseOperator(this.rule.condition),
        threshold: this.parseThreshold(this.rule.condition),
        actions: [action],
        action: action,
        actionDevice: this.rule.actionDevice || 'System',
        actionDevices: {
          turn_on: action === 'turn_on' ? (this.rule.actionDevice || '') : '',
          turn_off: action === 'turn_off' ? (this.rule.actionDevice || '') : ''
        },
        notificationMethods: this.rule.notificationMethods || ['web'],
        isActive: this.rule.isActive ?? true
      };
      
      // Try to infer sensor type if devices are already loaded
      if (this.devices.length > 0) {
        this.inferSensorType();
      }
    }
  }

  loadDevices() {
    this.rulesService.getDevices().subscribe({
      next: (devices) => {
        try {
          const activeDevices = devices?.filter(d => d?.isActive) || [];
          this.devices = activeDevices.filter(device =>
            this.authService.canControlDevice(device.id, device.subAccountId)
          );
          
          if (this.rule && this.formData.triggerDevice && !this.formData.sensorType) {
            this.inferSensorType();
          }
        } catch {
          this.devices = [];
        }
      },
      error: () => {
        this.devices = [];
      }
    });
  }

  inferSensorType() {
    let device = this.devices.find(d => d.id === this.formData.triggerDevice);
    if (!device) {
      device = this.devices.find(d => d.name === this.formData.triggerDevice);
    }
    
    if (device) {
      const deviceName = device.name.toLowerCase();
      if (deviceName.includes('motion')) this.formData.sensorType = 'Motion';
      else if (deviceName.includes('temperature') || deviceName.includes('temp')) this.formData.sensorType = 'Temperature';
      else if (deviceName.includes('humidity')) this.formData.sensorType = 'Humidity';
      else if (deviceName.includes('light')) this.formData.sensorType = 'Light';
      else if (deviceName.includes('smoke')) this.formData.sensorType = 'Smoke';
      else if (deviceName.includes('co2')) this.formData.sensorType = 'CO2';
      else if (deviceName.includes('water')) this.formData.sensorType = 'WaterLeak';
      else if (deviceName.includes('door')) this.formData.sensorType = 'Door';
    }
  }

  get filteredDevices(): RuleDevice[] {
    if (!this.formData.sensorType) return this.devices;
    return this.devices.filter(d => 
      d.name.toLowerCase().includes(this.formData.sensorType.toLowerCase())
    );
  }

  get availableRuleTypes() {
    const sensorInfo = this.selectedSensorTypeInfo;
    if (!sensorInfo) return this.ruleTypes;

    // For sensors without values (Motion, Door, Smoke, WaterLeak), only show detection and no_data
    if (!sensorInfo.hasValue) {
      return [
        { value: 'threshold', label: 'Detection', description: 'When sensor detects activity', icon: '🎯' },
        { value: 'no_data', label: 'Device Offline', description: 'When device stops responding', icon: '📡' }
      ] as { value: RuleType; label: string; description: string; icon: string }[];
    }

    // For value-based sensors, show all options
    return this.ruleTypes;
  }

  get selectedSensorTypeInfo() {
    return this.sensorTypes.find(t => t.value === this.formData.sensorType);
  }

  get shouldShowThreshold(): boolean {
    return this.selectedSensorTypeInfo?.hasValue ?? true;
  }

  toggleAction(actionValue: string) {
    const idx = this.formData.actions.indexOf(actionValue);
    if (idx > -1) {
      this.formData.actions.splice(idx, 1);
    } else {
      this.formData.actions.push(actionValue);
    }
    // Update legacy action field for backward compatibility
    this.formData.action = this.formData.actions[0] || 'notify';
  }

  hasAction(actionValue: string): boolean {
    return this.formData.actions.includes(actionValue);
  }

  toggleNotification(method: NotificationMethod) {
    const idx = this.formData.notificationMethods.indexOf(method);
    if (idx > -1) {
      this.formData.notificationMethods.splice(idx, 1);
    } else {
      this.formData.notificationMethods.push(method);
    }
  }

  hasNotification(method: NotificationMethod): boolean {
    return this.formData.notificationMethods.includes(method);
  }

  getThresholdLabel(): string {
    switch (this.formData.ruleType) {
      case 'no_data': return 'Minutes without data';
      case 'spike': return 'Percent change (%)';
      default: return 'Threshold value';
    }
  }

  getThresholdPlaceholder(): string {
    switch (this.formData.ruleType) {
      case 'no_data': return 'e.g. 5';
      case 'spike': return 'e.g. 20';
      default: return 'e.g. 30';
    }
  }

  onSubmit() {
    // Validate device access before saving
    const triggerDevice = this.devices.find(d => d.id === this.formData.triggerDevice);
    if (triggerDevice && !this.authService.canControlDevice(triggerDevice.id, triggerDevice.subAccountId)) {
      alert('You do not have permission to create rules for this device.');
      return;
    }

    // Validate that at least one action is selected
    if (this.formData.actions.length === 0) {
      alert('Please select at least one action.');
      return;
    }

    // For detection sensors (no value), set threshold to 0 and operator to >
    if (!this.shouldShowThreshold && this.formData.ruleType === 'threshold') {
      this.formData.threshold = 0;
      this.formData.operator = '>';
    }

    const condition = this.rulesService.buildCondition(
      this.formData.ruleType,
      this.formData.operator,
      this.formData.threshold
    );

    // Note: Currently saving as separate rules for each action
    // The backend expects one action per rule
    this.formData.actions.forEach((actionType, index) => {
      let actionDevice = 'System';
      let actionValue = actionType;

      // Determine action device based on action type
      if (actionType === 'turn_on') {
        actionDevice = this.formData.actionDevices.turn_on || 'System';
        actionValue = 'TurnOn';
      } else if (actionType === 'turn_off') {
        actionDevice = this.formData.actionDevices.turn_off || 'System';
        actionValue = 'TurnOff';
      } else if (actionType === 'notify') {
        actionDevice = 'System';
        actionValue = 'SystemAlert';
      }

      const ruleName = this.formData.actions.length > 1
        ? `${this.formData.name} - Action ${index + 1}`
        : this.formData.name;

      const ruleToSave: AutomationRule = {
        id: index === 0 ? this.rule?.id : undefined, // Only first rule keeps the original ID when editing
        name: ruleName,
        triggerDevice: this.formData.triggerDevice,
        condition: condition,
        actionDevice: actionDevice,
        action: actionValue,
        actionParameters: JSON.stringify({
          notificationMethods: actionType === 'notify' ? this.formData.notificationMethods : []
        }),
        isActive: this.formData.isActive,
        ruleType: this.formData.ruleType,
        operator: this.formData.operator,
        threshold: this.formData.threshold,
        notificationMethods: actionType === 'notify' ? this.formData.notificationMethods : []
      };

      this.save.emit(ruleToSave);
    });
  }

  // Parsing helpers for editing existing rules
  private parseRuleType(condition: string): RuleType {
    if (condition?.includes('NoData')) return 'no_data';
    if (condition?.includes('Spike')) return 'spike';
    return 'threshold';
  }

  private parseOperator(condition: string): Operator {
    if (condition?.includes('>=')) return '>=';
    if (condition?.includes('<=')) return '<=';
    if (condition?.includes('>')) return '>';
    if (condition?.includes('<')) return '<';
    if (condition?.includes('=')) return '=';
    return '>';
  }

  private parseThreshold(condition: string): number {
    const match = condition?.match(/[\d.]+/);
    return match ? parseFloat(match[0]) : 25;
  }
}
