import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RulesService, AutomationRule } from '../../services/rules.service';
import { RuleFormComponent } from './rule-form/rule-form.component';

@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, RuleFormComponent, CommonModule],
  templateUrl: './rules.component.html',
  styleUrls: ['./rules.component.css']
})
export class RulesComponent implements OnInit {
  rules: AutomationRule[] = [];
  showForm = false;
  selectedRule: AutomationRule | null = null;

  constructor(private rulesService: RulesService) { }

  ngOnInit() {
    this.loadRules();
  }

  loadRules() {
    this.rulesService.getRules().subscribe({
      next: (data) => this.rules = data,
      error: (err) => console.error('Error loading rules:', err)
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
      // Update
      this.rulesService.updateRule(this.selectedRule.id, rule).subscribe(() => {
        this.loadRules();
        this.closeForm();
      });
    } else {
      // Create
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
