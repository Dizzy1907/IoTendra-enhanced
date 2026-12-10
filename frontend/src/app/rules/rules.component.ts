import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AutomationRule, RuleDevice, RulesService } from '../services/rules.service';
import { UI, ToastService } from '../ui';
import {
  DraftErrors,
  RuleDraft,
  RuleKind,
  RuleMethod,
  buildStored,
  conditionTouched,
  draftErrors,
  isCustomCondition,
  draftFromRule,
  emptyDraft,
  isDetectionSensor,
  operatorOptions,
  ruleName,
  ruleSentence,
} from './rules-logic';

interface RuleRow {
  rule: AutomationRule;
  sentence: string;
  name: string;
}

/**
 * Rules (admin only): one sentence per rule with an on/off switch, and a side sheet to
 * create or edit. Saved rules keep the shape the server and rule engine already read.
 */
@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rules.component.html',
  styleUrl: './rules.component.css',
})
export class RulesComponent implements OnInit {
  private readonly api = inject(RulesService);
  private readonly toast = inject(ToastService);

  protected readonly loaded = signal(false);
  protected readonly loadFailed = signal(false);
  private readonly rules = signal<AutomationRule[]>([]);
  private readonly devices = signal<RuleDevice[]>([]);
  protected readonly devicesFailed = signal(false);
  protected readonly pending = signal<string[]>([]);

  protected readonly rows = computed<RuleRow[]>(() =>
    this.rules().map(rule => {
      const sentence = ruleSentence(rule);
      const name = rule.name && rule.name !== sentence ? rule.name : '';
      return { rule, sentence, name };
    }),
  );

  // Sheet state
  protected readonly sheetOpen = signal(false);
  protected readonly editing = signal<AutomationRule | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly draft = signal<RuleDraft>(emptyDraft());

  protected readonly sensors = computed(() => {
    const names = this.devices().filter(d => (d.type ?? '').toLowerCase() !== 'actuator').map(d => d.name);
    const current = this.draft().triggerDevice;
    if (current && !names.includes(current)) names.push(current);
    return names.sort((a, b) => a.localeCompare(b));
  });
  protected readonly actuators = computed(() => {
    const names = this.devices().filter(d => (d.type ?? '').toLowerCase() === 'actuator').map(d => d.name);
    const current = this.draft().actionDevice;
    if (current && !names.includes(current)) names.push(current);
    return names.sort((a, b) => a.localeCompare(b));
  });

  protected readonly detection = computed(() => isDetectionSensor(this.draft().triggerDevice));
  protected readonly kindOptions = computed(() =>
    this.detection()
      ? [
          { value: 'threshold', label: 'Detects activity' },
          { value: 'no_data', label: 'Stops sending data' },
        ]
      : [
          { value: 'threshold', label: 'Passes a limit' },
          { value: 'no_data', label: 'Stops sending data' },
        ],
  );
  protected readonly actionOptions = [
    { value: 'notify', label: 'Notify me' },
    { value: 'turn_on', label: 'Turn on' },
    { value: 'turn_off', label: 'Turn off' },
  ];
  protected readonly operators = operatorOptions;
  protected readonly methodChoices: { value: RuleMethod; label: string }[] = [
    { value: 'web', label: 'In the app' },
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'Text message' },
  ];

  protected readonly errors = computed<DraftErrors>(() => (this.submitted() ? draftErrors(this.draft(), this.detection()) : {}));
  protected readonly thresholdLabel = computed(() => {
    const k = this.draft().kind;
    return k === 'no_data' ? 'Minutes without data' : k === 'spike' ? 'Percent change' : 'Value';
  });
  protected readonly preview = computed(() => ruleSentence(this.toPayload(this.draft())));

  /** A stored condition the form cannot rebuild (compound or unusual). Kept unless the trigger fields change. */
  protected readonly customCondition = computed(() => {
    const o = this.editing();
    return !!o && isCustomCondition(o.condition) && !conditionTouched(this.draft(), o);
  });

  // Delete dialog
  protected readonly deleting = signal<AutomationRule | null>(null);
  protected readonly ruleText = (r: AutomationRule) => ruleSentence(r) + '.';

  ngOnInit(): void {
    this.api.getDevices().subscribe({ next: d => this.devices.set(d), error: () => this.devicesFailed.set(true) });
    this.refresh();
  }

  private refresh(): void {
    this.api.getRules().subscribe({
      next: r => {
        this.rules.set(r);
        this.loaded.set(true);
        this.loadFailed.set(false);
      },
      error: () => {
        this.loaded.set(true);
        this.loadFailed.set(true);
      },
    });
  }

  // Switch
  protected toggle(rule: AutomationRule, on: boolean): void {
    const id = rule.id!;
    if (this.pending().includes(id)) return;
    const previous = !!rule.isActive;
    this.pending.update(p => [...p, id]);
    this.patch(id, on);
    const settle = () => this.pending.update(p => p.filter(x => x !== id));
    this.api.updateRule(id, { ...rule, isActive: on }).subscribe({
      next: () => {
        settle();
        this.toast.show(`Rule turned ${on ? 'on' : 'off'}`, 'info');
      },
      error: () => {
        settle();
        this.patch(id, previous);
        this.toast.show(`Could not turn the rule ${on ? 'on' : 'off'}. Try again.`, 'error');
      },
    });
  }

  private patch(id: string, isActive: boolean): void {
    this.rules.update(list => list.map(r => (r.id === id ? { ...r, isActive } : r)));
  }

  // Sheet
  protected openCreate(): void {
    this.editing.set(null);
    this.submitted.set(false);
    this.draft.set(emptyDraft());
    this.sheetOpen.set(true);
  }

  protected openEdit(rule: AutomationRule): void {
    this.editing.set(rule);
    this.submitted.set(false);
    this.draft.set(draftFromRule(rule));
    this.sheetOpen.set(true);
  }

  protected closeSheet(): void {
    if (this.saving()) return;
    this.sheetOpen.set(false);
  }

  protected set<K extends keyof RuleDraft>(key: K, value: RuleDraft[K]): void {
    this.draft.update(d => ({ ...d, [key]: value }));
  }

  protected setTrigger(name: string): void {
    this.draft.update(d => {
      const next = { ...d, triggerDevice: name };
      // Detection sensors have no number to compare, so a sudden change makes no sense for them.
      if (isDetectionSensor(name) && next.kind === 'spike') next.kind = 'threshold';
      return next;
    });
  }

  protected setKind(value: string): void {
    this.set('kind', value as RuleKind);
  }

  protected setAction(value: string): void {
    this.draft.update(d => ({ ...d, action: value as RuleDraft['action'], actionDevice: '' }));
  }

  protected setThreshold(value: string | number | null): void {
    this.set('threshold', value === '' || value === null ? null : Number(value));
  }

  protected methodOn(m: RuleMethod): boolean {
    return this.draft().methods.includes(m);
  }

  protected toggleMethod(m: RuleMethod, on: boolean): void {
    this.draft.update(d => ({ ...d, methods: on ? [...d.methods, m] : d.methods.filter(x => x !== m) }));
  }

  /** The shape the server stores. Fields the person did not touch keep their stored value. */
  private toPayload(d: RuleDraft): AutomationRule {
    const original = this.editing();
    const notify = d.action === 'notify';
    const detect = isDetectionSensor(d.triggerDevice) && d.kind === 'threshold';
    const parts = buildStored(d, original, isDetectionSensor(d.triggerDevice));
    return {
      name: d.name.trim(),
      triggerDevice: d.triggerDevice,
      ...parts,
      cooldownSeconds: original?.cooldownSeconds ?? 0,
      isActive: d.isActive,
      ruleType: d.kind,
      operator: detect ? '>' : d.operator,
      threshold: detect ? 0 : (d.threshold ?? 0),
      notificationMethods: notify ? d.methods : [],
    };
  }

  protected save(): void {
    this.submitted.set(true);
    const d = this.draft();
    if (Object.keys(draftErrors(d, this.detection())).length > 0) return;

    const payload = this.toPayload(d);
    payload.name = ruleName(d, ruleSentence(payload));
    const editing = this.editing();
    this.saving.set(true);

    const done = (message: string) => {
      this.saving.set(false);
      this.sheetOpen.set(false);
      this.toast.show(message, 'info');
      this.refresh();
    };
    const failed = (message: string) => {
      this.saving.set(false);
      this.toast.show(message, 'error');
    };

    if (editing?.id) {
      this.api.updateRule(editing.id, payload).subscribe({
        next: () => done('Changes saved'),
        error: () => failed('Could not save changes. Check the rule and try again.'),
      });
    } else {
      this.api.createRule(payload).subscribe({
        next: () => done('Rule created'),
        error: () => failed('Could not create the rule. Check the sensor and action, then try again.'),
      });
    }
  }

  /** Undo for a delete: the same rule is created again (it gets a new id). */
  private restore(rule: AutomationRule): void {
    this.api.createRule({ ...rule, id: undefined }).subscribe({
      next: () => { this.refresh(); this.toast.show('Rule is back'); },
      error: () => this.toast.show('Could not bring the rule back. Create it again from Add rule.', 'error'),
    });
  }

  // Delete
  protected confirmDelete(): void {
    const rule = this.deleting();
    if (!rule?.id) return;
    this.deleting.set(null);
    this.api.deleteRule(rule.id).subscribe({
      next: () => {
        this.rules.update(l => l.filter(r => r.id !== rule.id));
        this.toast.show('Rule deleted', 'info', { label: 'Undo', run: () => this.restore(rule) });
      },
      error: () => this.toast.show('Could not delete the rule. Try again.', 'error'),
    });
  }
}
