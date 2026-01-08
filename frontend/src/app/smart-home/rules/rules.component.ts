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
      error: (err) => console.error('Error loading rules:', err)
    });
  }
  
  extractFilterOptions() {
    const rooms = new Set<string>();
    const sensors = new Set<string>();
    
    this.rules.forEach(rule => {
      if (rule.actionDevice) rooms.add(rule.actionDevice);
      if (rule.triggerDevice) sensors.add(rule.triggerDevice);
    });
    
    this.roomOptions = Array.from(rooms).sort();
    this.sensorOptions = Array.from(sensors).sort();
  }
  
  applyFilters() {
    this.filteredRules = this.rules.filter(rule => {
      const statusMatch = this.statusFilter === 'all' || 
        (this.statusFilter === 'active' && rule.isActive) ||
        (this.statusFilter === 'inactive' && !rule.isActive);
      
      const roomMatch = this.roomFilter === 'all' || rule.actionDevice === this.roomFilter;
      const sensorMatch = this.sensorFilter === 'all' || rule.triggerDevice === this.sensorFilter;
      
      return statusMatch && roomMatch && sensorMatch;
    });
  }
  
  onFilterChange() {
    this.applyFilters();
  }
  
  toggleRule(rule: AutomationRule) {
    const updatedRule = { ...rule, isActive: !rule.isActive };
    this.rulesService.updateRule(rule.id!, updatedRule).subscribe(() => {
      this.loadRules();
    });
  }

  openForm() {
    this.selectedRule = null;
    this.showForm = true;
  }

  editRule(rule: AutomationRule) {
    this.selectedRule = { ...rule }; // Clone to avoid direct mutation
    this.showForm = true;
  }

  deleteRule(id: string) {
    if (confirm('Are you sure you want to delete this rule?')) {
      this.rulesService.deleteRule(id).subscribe(() => {
        this.loadRules();
      });
    }
  }

  onSave(rule: AutomationRule) {
    if (this.selectedRule && this.selectedRule.id) {
      this.rulesService.updateRule(this.selectedRule.id, rule).subscribe(() => {
        this.loadRules();
        this.closeForm();
      });
    } else {
      this.rulesService.createRule(rule).subscribe(() => {
        this.loadRules();
        this.closeForm();
      });
    }
  }

  closeForm() {
    this.showForm = false;
    this.selectedRule = null;
  }
}
