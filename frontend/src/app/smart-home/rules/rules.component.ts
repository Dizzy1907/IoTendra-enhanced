import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RulesService, AutomationRule } from '../../services/rules.service';
import { RuleFormComponent } from './rule-form/rule-form.component';

@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, RuleFormComponent],
  templateUrl: './rules.component.html',
  styleUrls: ['./rules.component.css']
})
export class RulesComponent implements OnInit {
  rules: AutomationRule[] = [];
  filteredRules: AutomationRule[] = [];
  showForm = false;
  selectedRule: AutomationRule | null = null;
  
  // Filter properties
  statusFilter = 'all';
  roomFilter = 'all';
  sensorFilter = 'all';
  
  // Filter options
  roomOptions: string[] = [];
  sensorOptions: string[] = [];

  constructor(private rulesService: RulesService) { }

  ngOnInit() {
    this.loadRules();
  }

  loadRules() {
    this.rulesService.getRules().subscribe({
      next: (data) => {
        this.rules = data;
        this.extractFilterOptions();
        this.applyFilters();
      },
      error: () => { /* Error loading rules */ }
    });
  }

  extractFilterOptions() {
    const rooms = new Set<string>();
    const sensors = new Set<string>();

    try {
      this.rules.forEach(rule => {
        if (rule?.actionDevice) rooms.add(rule.actionDevice);
        if (rule?.triggerDevice) sensors.add(rule.triggerDevice);
      });

      this.roomOptions = Array.from(rooms).sort();
      this.sensorOptions = Array.from(sensors).sort();
    } catch {
      this.roomOptions = [];
      this.sensorOptions = [];
    }
  }

  applyFilters() {
    try {
      this.filteredRules = this.rules.filter(rule => {
        const statusMatch = this.statusFilter === 'all' ||
          (this.statusFilter === 'active' && rule?.isActive) ||
          (this.statusFilter === 'inactive' && !rule?.isActive);

        const roomMatch = this.roomFilter === 'all' || rule?.actionDevice === this.roomFilter;
        const sensorMatch = this.sensorFilter === 'all' || rule?.triggerDevice === this.sensorFilter;

        return statusMatch && roomMatch && sensorMatch;
      });
    } catch {
      this.filteredRules = [];
    }
  }

  onFilterChange() {
    this.applyFilters();
  }

  toggleRule(rule: AutomationRule) {
    const updatedRule = { ...rule, isActive: !rule.isActive };
    this.rulesService.updateRule(rule.id!, updatedRule).subscribe({
      next: () => this.loadRules(),
      error: () => { /* Error toggling rule */ }
    });
  }

  openForm() {
    this.selectedRule = null;
    this.showForm = true;
  }

  editRule(rule: AutomationRule) {
    this.selectedRule = { ...rule };
    this.showForm = true;
  }

  deleteRule(id: string) {
    if (window.confirm('Are you sure you want to delete this rule?')) {
      this.rulesService.deleteRule(id).subscribe({
        next: () => this.loadRules(),
        error: () => { /* Error deleting rule */ }
      });
    }
  }

  onSave(rule: AutomationRule) {
    if (this.selectedRule && this.selectedRule.id) {
      this.rulesService.updateRule(this.selectedRule.id, rule).subscribe({
        next: () => {
          this.loadRules();
          this.closeForm();
        },
        error: () => { /* Error updating rule */ }
      });
    } else {
      this.rulesService.createRule(rule).subscribe({
        next: () => {
          this.loadRules();
          this.closeForm();
        },
        error: () => { /* Error creating rule */ }
      });
    }
  }

  closeForm() {
    this.showForm = false;
    this.selectedRule = null;
  }

  // Convert technical rule format to plain, user-friendly language
  getFriendlyDescription(rule: AutomationRule): { when: string; then: string } {
    const condition = rule.condition || '';
    const action = rule.action || '';
    const actionDevice = rule.actionDevice || '';
    const triggerDevice = rule.triggerDevice || '';
    const deviceLower = triggerDevice.toLowerCase();

    // Detect sensor type from device name
    const sensorType = this.detectSensorType(deviceLower);
    const icon = this.getSensorIcon(sensorType);

    // Build the action description in plain English
    const actionDesc = this.getPlainActionDescription(action, actionDevice);

    // Build natural language description based on sensor type
    if (condition.includes('NoData')) {
      const minutes = parseInt(condition.match(/\d+/)?.[0] || '5');
      return {
        when: `${icon} If "${triggerDevice}" stops sending data for ${minutes} minutes, ${actionDesc}`,
        then: ''
      };
    }

    // Extract threshold value
    const thresholdMatch = condition.match(/[\d.]+/);
    const threshold = thresholdMatch ? parseFloat(thresholdMatch[0]) : 0;
    const isGreaterThan = condition.includes('>');
    const isLessThan = condition.includes('<');

    // Generate sensor-specific description in plain English
    const description = this.generatePlainDescription(sensorType, triggerDevice, threshold, isGreaterThan, isLessThan, actionDesc, icon);

    return { when: description, then: '' };
  }

  private detectSensorType(deviceName: string): string {
    if (deviceName.includes('motion') || deviceName.includes('pir')) return 'motion';
    if (deviceName.includes('smoke') || deviceName.includes('fire')) return 'smoke';
    if (deviceName.includes('water') || deviceName.includes('leak') || deviceName.includes('flood')) return 'waterleak';
    if (deviceName.includes('door') || deviceName.includes('window') || deviceName.includes('contact')) return 'door';
    if (deviceName.includes('temp') || deviceName.includes('sıcaklık')) return 'temperature';
    if (deviceName.includes('humid') || deviceName.includes('nem')) return 'humidity';
    if (deviceName.includes('co2') || deviceName.includes('carbon')) return 'co2';
    if (deviceName.includes('light') || deviceName.includes('lux') || deviceName.includes('ışık')) return 'light';
    if (deviceName.includes('distance') || deviceName.includes('ultrasonic') || deviceName.includes('mesafe')) return 'distance';
    if (deviceName.includes('curtain') || deviceName.includes('perde')) return 'curtain';
    if (deviceName.includes('relay') || deviceName.includes('röle')) return 'relay';
    return 'generic';
  }

  // Public method to get icon for rule card
  getRuleIcon(rule: AutomationRule): string {
    const deviceLower = (rule.triggerDevice || '').toLowerCase();
    const sensorType = this.detectSensorType(deviceLower);
    return this.getSensorIcon(sensorType);
  }

  private getSensorIcon(sensorType: string): string {
    const icons: Record<string, string> = {
      'motion': '🏃',
      'smoke': '🔥',
      'waterleak': '💧',
      'door': '🚪',
      'temperature': '🌡️',
      'humidity': '💦',
      'co2': '🌬️',
      'light': '💡',
      'distance': '📏',
      'curtain': '🪟',
      'relay': '⚡',
      'generic': '📡'
    };
    return icons[sensorType] || '📡';
  }

  private getActionDescription(action: string, actionDevice: string): string {
    const actionLower = action.toLowerCase();
    if (actionLower.includes('systemalert') || actionLower.includes('alert') || actionLower.includes('notify')) {
      return 'send alert notification';
    }
    if (actionLower.includes('turnon') || action === 'ON' || actionLower === 'on') {
      return `turn ON ${actionDevice}`;
    }
    if (actionLower.includes('turnoff') || action === 'OFF' || actionLower === 'off') {
      return `turn OFF ${actionDevice}`;
    }
    if (actionLower.includes('toggle')) {
      return `toggle ${actionDevice}`;
    }
    return action;
  }

  // Plain English action descriptions for non-technical users
  private getPlainActionDescription(action: string, actionDevice: string): string {
    const actionLower = action.toLowerCase();
    if (actionLower.includes('systemalert') || actionLower.includes('alert') || actionLower.includes('notify') || actionLower.includes('sensor_offline')) {
      return 'you will receive a notification on your phone or email';
    }
    if (actionLower.includes('turnon') || action === 'ON' || actionLower === 'on') {
      return `"${actionDevice}" will automatically turn on`;
    }
    if (actionLower.includes('turnoff') || action === 'OFF' || actionLower === 'off') {
      return `"${actionDevice}" will automatically turn off`;
    }
    if (actionLower.includes('toggle')) {
      return `"${actionDevice}" will switch its current state`;
    }
    return `the system will perform: ${action}`;
  }

  private generateSensorDescription(
    sensorType: string,
    triggerDevice: string,
    threshold: number,
    isGreaterThan: boolean,
    isLessThan: boolean,
    actionDesc: string
  ): string {
    const icon = this.getSensorIcon(sensorType);

    switch (sensorType) {
      case 'motion':
        if (threshold === 0 && isGreaterThan) {
          return `${icon} When motion is detected → ${actionDesc}`;
        }
        return `${icon} When movement is detected → ${actionDesc}`;

      case 'smoke':
        if (threshold === 0 && isGreaterThan) {
          return `${icon} When smoke is detected → ${actionDesc}`;
        }
        return `${icon} When smoke alarm triggers → ${actionDesc}`;

      case 'waterleak':
        if (threshold === 0 && isGreaterThan) {
          return `${icon} When water leak is detected → ${actionDesc}`;
        }
        return `${icon} When flooding is detected → ${actionDesc}`;

      case 'door':
        if (threshold === 0 && isGreaterThan) {
          return `${icon} When door/window is opened → ${actionDesc}`;
        }
        if (isLessThan && threshold === 1) {
          return `${icon} When door/window is closed → ${actionDesc}`;
        }
        return `${icon} When door/window state changes → ${actionDesc}`;

      case 'temperature':
        if (isGreaterThan) {
          return `${icon} When temperature exceeds ${threshold}°C → ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When temperature drops below ${threshold}°C → ${actionDesc}`;
        }
        return `${icon} When temperature reaches ${threshold}°C → ${actionDesc}`;

      case 'humidity':
        if (isGreaterThan) {
          return `${icon} When humidity exceeds ${threshold}% → ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When humidity drops below ${threshold}% → ${actionDesc}`;
        }
        return `${icon} When humidity reaches ${threshold}% → ${actionDesc}`;

      case 'co2':
        if (isGreaterThan) {
          return `${icon} When CO₂ level exceeds ${threshold} ppm (poor air quality) → ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When CO₂ level drops below ${threshold} ppm → ${actionDesc}`;
        }
        return `${icon} When CO₂ reaches ${threshold} ppm → ${actionDesc}`;

      case 'light':
        if (isGreaterThan) {
          return `${icon} When it gets too bright (>${threshold} lux) → ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When it gets too dark (<${threshold} lux) → ${actionDesc}`;
        }
        return `${icon} When light level changes → ${actionDesc}`;

      case 'distance':
        if (isGreaterThan) {
          return `${icon} When object moves away (>${threshold}cm) → ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When object detected within ${threshold}cm → ${actionDesc}`;
        }
        return `${icon} When distance changes → ${actionDesc}`;

      case 'curtain':
        if (isGreaterThan && threshold >= 50) {
          return `${icon} When curtain is mostly open (>${threshold}%) → ${actionDesc}`;
        }
        if (isLessThan && threshold <= 50) {
          return `${icon} When curtain is mostly closed (<${threshold}%) → ${actionDesc}`;
        }
        return `${icon} When curtain position changes → ${actionDesc}`;

      default:
        if (isGreaterThan) {
          return `📡 When ${triggerDevice} value exceeds ${threshold} → ${actionDesc}`;
        }
        if (isLessThan) {
          return `📡 When ${triggerDevice} value drops below ${threshold} → ${actionDesc}`;
        }
        return `📡 When ${triggerDevice} triggers → ${actionDesc}`;
    }
  }

  // Generate plain English descriptions that non-technical users can easily understand
  private generatePlainDescription(
    sensorType: string,
    triggerDevice: string,
    threshold: number,
    isGreaterThan: boolean,
    isLessThan: boolean,
    actionDesc: string,
    icon: string
  ): string {
    switch (sensorType) {
      case 'motion':
        return `${icon} When movement is detected by "${triggerDevice}", ${actionDesc}`;

      case 'smoke':
        return `${icon} If smoke or fire is detected by "${triggerDevice}", ${actionDesc}`;

      case 'waterleak':
        return `${icon} If water leakage is detected by "${triggerDevice}", ${actionDesc}`;

      case 'door':
        if (threshold === 0 && isGreaterThan) {
          return `${icon} When the door or window monitored by "${triggerDevice}" is opened, ${actionDesc}`;
        }
        if (isLessThan && threshold === 1) {
          return `${icon} When the door or window monitored by "${triggerDevice}" is closed, ${actionDesc}`;
        }
        return `${icon} When "${triggerDevice}" detects the door or window opening or closing, ${actionDesc}`;

      case 'temperature':
        if (isGreaterThan) {
          return `${icon} When the temperature measured by "${triggerDevice}" goes above ${threshold}°C, ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When the temperature measured by "${triggerDevice}" drops below ${threshold}°C, ${actionDesc}`;
        }
        return `${icon} When the temperature reaches ${threshold}°C, ${actionDesc}`;

      case 'humidity':
        if (isGreaterThan) {
          return `${icon} When the humidity level goes above ${threshold}%, ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When the humidity level drops below ${threshold}%, ${actionDesc}`;
        }
        return `${icon} When humidity reaches ${threshold}%, ${actionDesc}`;

      case 'co2':
        if (isGreaterThan) {
          return `${icon} When the air quality becomes poor (CO₂ above ${threshold} ppm), ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When the air quality improves (CO₂ below ${threshold} ppm), ${actionDesc}`;
        }
        return `${icon} When CO₂ level changes significantly, ${actionDesc}`;

      case 'light':
        if (isGreaterThan) {
          return `${icon} When it becomes too bright (light above ${threshold} lux), ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When it becomes too dark (light below ${threshold} lux), ${actionDesc}`;
        }
        return `${icon} When the lighting conditions change, ${actionDesc}`;

      case 'distance':
        if (isGreaterThan) {
          return `${icon} When an object moves away (distance more than ${threshold}cm), ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When something comes close (within ${threshold}cm), ${actionDesc}`;
        }
        return `${icon} When the distance sensor detects movement, ${actionDesc}`;

      case 'curtain':
        if (isGreaterThan && threshold >= 50) {
          return `${icon} When the curtain is mostly open (more than ${threshold}%), ${actionDesc}`;
        }
        if (isLessThan && threshold <= 50) {
          return `${icon} When the curtain is mostly closed (less than ${threshold}%), ${actionDesc}`;
        }
        return `${icon} When the curtain position changes, ${actionDesc}`;

      case 'relay':
        if (isGreaterThan) {
          return `${icon} When "${triggerDevice}" is turned on, ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When "${triggerDevice}" is turned off, ${actionDesc}`;
        }
        return `${icon} When "${triggerDevice}" changes state, ${actionDesc}`;

      default:
        if (isGreaterThan) {
          return `${icon} When "${triggerDevice}" reading goes above ${threshold}, ${actionDesc}`;
        }
        if (isLessThan) {
          return `${icon} When "${triggerDevice}" reading drops below ${threshold}, ${actionDesc}`;
        }
        return `${icon} When "${triggerDevice}" is triggered, ${actionDesc}`;
    }
  }
}
