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
    { value: 'threshold', label: 'Threshold Alert', description: 'Trigger when value crosses a limit', icon: '📊' },
    { value: 'no_data', label: 'Sensor Offline', description: 'Trigger when sensor stops sending data', icon: '📡' },
    { value: 'spike', label: 'Spike Detection', description: 'Trigger when value changes rapidly', icon: '⚡' }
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
    { value: 'turn_off', label: 'Turn Off Device', icon: '🔌' },
    { value: 'set_color', label: 'Set Color', icon: '🎨' }
  ];

  notificationOptions: { value: NotificationMethod; label: string; icon: string }[] = [
    { value: 'web', label: 'Web Notification', icon: '🌐' },
    { value: 'email', label: 'Email', icon: '📧' },
    { value: 'sms', label: 'SMS', icon: '📱' }
  ];

  // Form data
  formData = {
    name: '',
    triggerDevice: '',
    ruleType: 'threshold' as RuleType,
    operator: '>' as Operator,
    threshold: 25,
    action: 'notify',
    actionDevice: 'System',
    notificationMethods: ['web'] as NotificationMethod[],
    isActive: true
  };

  constructor(private rulesService: RulesService, private authService: AuthService) { }

  ngOnInit() {
    this.loadDevices();
  }

  ngOnChanges() {
    if (this.rule) {
      // Parse existing rule into form data
      this.formData = {
        name: this.rule.name || '',
        triggerDevice: this.rule.triggerDevice || '',
        ruleType: this.parseRuleType(this.rule.condition),
        operator: this.parseOperator(this.rule.condition),
        threshold: this.parseThreshold(this.rule.condition),
        action: this.rule.action || 'notify',
        actionDevice: this.rule.actionDevice || 'System',
        notificationMethods: this.rule.notificationMethods || ['web'],
        isActive: this.rule.isActive ?? true
      };
    }
  }

  loadDevices() {
    this.rulesService.getDevices().subscribe({
      next: (devices) => {
        try {
          // Filter devices based on user permissions
          const activeDevices = devices?.filter(d => d?.isActive) || [];
          this.devices = activeDevices.filter(device => 
            this.authService.canControlDevice(device.id, device.subAccountId)
          );
        } catch (error) {
          console.error('Error filtering devices:', error);
          this.devices = [];
        }
      },
      error: (err) => {
        console.error('Failed to load devices:', err);
        this.devices = [];
      }
    });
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

    const condition = this.rulesService.buildCondition(
      this.formData.ruleType,
      this.formData.operator,
      this.formData.threshold
    );

    const ruleToSave: AutomationRule = {
      id: this.rule?.id,
      name: this.formData.name,
      triggerDevice: this.formData.triggerDevice,
      condition: condition,
      actionDevice: this.formData.actionDevice,
      action: this.formData.action,
      actionParameters: JSON.stringify({ notificationMethods: this.formData.notificationMethods }),
      isActive: this.formData.isActive,
      ruleType: this.formData.ruleType,
      operator: this.formData.operator,
      threshold: this.formData.threshold,
      notificationMethods: this.formData.notificationMethods
    };

    this.save.emit(ruleToSave);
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
