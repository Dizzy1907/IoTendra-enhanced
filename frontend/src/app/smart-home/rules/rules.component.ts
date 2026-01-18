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

    let description = '';

    // Check if it's a detection sensor (Motion, Door, Smoke, WaterLeak)
    const isDetectionSensor = triggerDevice.toLowerCase().includes('motion') ||
                              triggerDevice.toLowerCase().includes('door') ||
                              triggerDevice.toLowerCase().includes('smoke') ||
                              triggerDevice.toLowerCase().includes('water');

    // Build natural language description
    if (condition.includes('NoData')) {
      const minutes = parseInt(condition.match(/\d+/)?.[0] || '5');
      description = `If device did not send data in last ${minutes} minute${minutes > 1 ? 's' : ''}, notify the user`;
    } else if (condition.includes('Value >') || condition.includes('>')) {
      const value = condition.match(/\d+/)?.[0] || '';
      
      // For detection sensors with value > 0, show "triggered" instead
      if (isDetectionSensor && value === '0') {
        if (action.includes('SystemAlert') || action.includes('Alert')) {
          description = `When ${triggerDevice} is triggered, notify the user`;
        } else if (action.includes('TurnOn') || action === 'ON') {
          description = `When ${triggerDevice} is triggered, turn on ${actionDevice}`;
        } else if (action.includes('TurnOff') || action === 'OFF') {
          description = `When ${triggerDevice} is triggered, turn off ${actionDevice}`;
        }
      } else {
        if (action.includes('SystemAlert') || action.includes('Alert')) {
          description = `If value exceeds ${value}, notify the user`;
        } else if (action.includes('TurnOn') || action === 'ON') {
          description = `If value exceeds ${value}, turn on ${actionDevice}`;
        } else if (action.includes('TurnOff') || action === 'OFF') {
          description = `If value exceeds ${value}, turn off ${actionDevice}`;
        }
      }
    } else if (condition.includes('Value <') || condition.includes('<')) {
      const value = condition.match(/\d+/)?.[0] || '';
      if (action.includes('SystemAlert') || action.includes('Alert')) {
        description = `If value drops below ${value}, notify the user`;
      } else if (action.includes('TurnOn') || action === 'ON') {
        description = `If value drops below ${value}, turn on ${actionDevice}`;
      } else if (action.includes('TurnOff') || action === 'OFF') {
        description = `If value drops below ${value}, turn off ${actionDevice}`;
      }
    } else if (condition.includes('SpikePercent')) {
      const percent = condition.match(/\d+/)?.[0] || '';
      description = `If value changes by more than ${percent}%, notify the user`;
    } else {
      // Fallback for unknown patterns
      description = `When ${condition}, ${action}`;
    }

    return { when: description, then: '' };
  }
}
