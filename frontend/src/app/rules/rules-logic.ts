/** Pure helpers for the rules page. No imports, so `node --test` can run them. */

export type RuleKind = 'threshold' | 'no_data' | 'spike';
export type RuleOperator = '>' | '<' | '=' | '>=' | '<=';
export type RuleMethod = 'email' | 'sms' | 'web';
export type RuleAction = 'notify' | 'turn_on' | 'turn_off';

/** The part of a saved rule the sentence needs. */
export interface RuleLike {
  triggerDevice?: string | null;
  condition?: string | null;
  actionDevice?: string | null;
  action?: string | null;
  actionParameters?: string | null;
}

export interface ParsedCondition {
  kind: RuleKind;
  operator: RuleOperator;
  value: number;
}

const DEFAULT_VALUE = 25;

/** Reads the condition string the server stores ("Value > 30", "NoData > 5", "SpikePercent > 20"). */
export function parseCondition(condition: string | null | undefined): ParsedCondition {
  const c = condition ?? '';
  const match = c.match(/-?\d+(\.\d+)?/);
  const value = match ? parseFloat(match[0]) : DEFAULT_VALUE;
  if (c.includes('NoData')) return { kind: 'no_data', operator: '>', value };
  if (c.includes('Spike')) return { kind: 'spike', operator: '>', value };
  const operator: RuleOperator = c.includes('>=') ? '>=' : c.includes('<=') ? '<=' : c.includes('>') ? '>' : c.includes('<') ? '<' : c.includes('=') ? '=' : '>';
  return { kind: 'threshold', operator, value };
}

/** Which kind of action a stored action string means. Old rules used several spellings. */
export function actionOf(action: string | null | undefined): RuleAction | 'other' {
  const a = (action ?? '').toLowerCase().replace(/[\s_-]/g, '');
  if (a === 'turnon' || a === 'on') return 'turn_on';
  if (a === 'turnoff' || a === 'off') return 'turn_off';
  if (a === 'systemalert' || a === 'notify' || a === 'alert' || a === 'sensoroffline' || a === 'sensoranomaly') return 'notify';
  return 'other';
}

/** Notification methods saved in the rule's parameters JSON. */
export function methodsOf(actionParameters: string | null | undefined): RuleMethod[] {
  try {
    const parsed = JSON.parse(actionParameters || '{}');
    const list = parsed?.notificationMethods;
    if (!Array.isArray(list)) return [];
    return list.map((m: unknown) => String(m).toLowerCase()).filter((m): m is RuleMethod => m === 'email' || m === 'sms' || m === 'web');
  } catch {
    return [];
  }
}

const METHOD_TEXT: Record<RuleMethod, string> = { email: 'by email', sms: 'by text message', web: 'in the app' };
const ORDER: RuleMethod[] = ['email', 'sms', 'web'];

/** "by email", "by email and in the app". The server always sends the in-app alert, so none listed means in the app. */
export function methodsText(methods: RuleMethod[]): string {
  const picked = ORDER.filter(m => methods.includes(m));
  const parts = (picked.length ? picked : ['web' as RuleMethod]).map(m => METHOD_TEXT[m]);
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const OPERATOR_TEXT: Record<RuleOperator, string> = {
  '>': 'is above',
  '<': 'is below',
  '=': 'is exactly',
  '>=': 'is at least',
  '<=': 'is at most',
};

export const operatorOptions: { value: RuleOperator; label: string }[] = [
  { value: '>', label: 'is above' },
  { value: '>=', label: 'is at least' },
  { value: '<', label: 'is below' },
  { value: '<=', label: 'is at most' },
  { value: '=', label: 'is exactly' },
];

/** Sensors that only report on/off or detected/clear. They get no number in the form. */
export function isDetectionSensor(name: string | null | undefined): boolean {
  const n = name ?? '';
  // Numeric sensors win, so "Water Temperature" still takes a number.
  if (/temp|humid|lux|light|co2|pressure|energy|power/i.test(n)) return false;
  return /motion|pir|smoke|fire|water|leak|flood|door|contact/i.test(n);
}

/** Same format as RulesService.buildCondition. */
export function serializeCondition(kind: RuleKind, operator: RuleOperator, value: number): string {
  if (kind === 'no_data') return `NoData > ${value}`;
  if (kind === 'spike') return `SpikePercent > ${value}`;
  return `Value ${operator} ${value}`;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** True when the stored condition cannot be rebuilt from the form's fields (compound, other syntax). */
export function isCustomCondition(condition: string | null | undefined): boolean {
  const c = squash(condition ?? '');
  if (!c) return false;
  const p = parseCondition(c);
  return squash(serializeCondition(p.kind, p.operator, p.value)) !== c;
}

function clean(name: string | null | undefined): string {
  const n = (name ?? '').trim();
  return n && n !== 'System' ? n : '';
}

/** "If Kitchen temperature is above 30, notify by email". */
export function ruleSentence(rule: RuleLike): string {
  const device = clean(rule.triggerDevice) || 'a sensor';
  const c = parseCondition(rule.condition);

  let when: string;
  if (isCustomCondition(rule.condition)) {
    when = `${device} meets "${squash(rule.condition ?? '')}"`;
  } else if (c.kind === 'no_data') {
    when = `${device} sends no data for ${c.value} ${c.value === 1 ? 'minute' : 'minutes'}`;
  } else if (c.kind === 'spike') {
    when = `${device} changes by more than ${c.value}% at once`;
  } else if (c.value === 0 && c.operator === '>') {
    when = `${device} is triggered`;
  } else {
    when = `${device} ${OPERATOR_TEXT[c.operator]} ${c.value}`;
  }

  const kind = actionOf(rule.action);
  const target = clean(rule.actionDevice) || 'a device';
  let then: string;
  if (kind === 'turn_on') then = `turn on ${target}`;
  else if (kind === 'turn_off') then = `turn off ${target}`;
  else if (kind === 'notify') then = `notify ${methodsText(methodsOf(rule.actionParameters))}`;
  else then = (rule.action ?? '').trim() || 'do nothing';

  return `If ${when}, ${then}`;
}

/** What the form edits. */
export interface RuleDraft {
  name: string;
  triggerDevice: string;
  kind: RuleKind;
  operator: RuleOperator;
  threshold: number | null;
  action: RuleAction;
  actionDevice: string;
  methods: RuleMethod[];
  isActive: boolean;
}

export function emptyDraft(): RuleDraft {
  return { name: '', triggerDevice: '', kind: 'threshold', operator: '>', threshold: null, action: 'notify', actionDevice: '', methods: ['web'], isActive: true };
}

export function draftFromRule(rule: RuleLike & { name?: string; isActive?: boolean }): RuleDraft {
  const c = parseCondition(rule.condition);
  const a = actionOf(rule.action);
  const methods = methodsOf(rule.actionParameters);
  return {
    name: rule.name ?? '',
    triggerDevice: clean(rule.triggerDevice),
    kind: c.kind,
    operator: c.operator,
    threshold: c.value,
    action: a === 'turn_on' || a === 'turn_off' ? a : 'notify',
    actionDevice: a === 'turn_on' || a === 'turn_off' ? clean(rule.actionDevice) : '',
    methods: methods.length ? methods : ['web'],
    isActive: rule.isActive ?? true,
  };
}

export interface DraftErrors {
  trigger?: string;
  threshold?: string;
  actionDevice?: string;
  methods?: string;
}

/** Field errors for the form, empty when it can be saved. */
export function draftErrors(d: RuleDraft, detection: boolean): DraftErrors {
  const e: DraftErrors = {};
  if (!d.triggerDevice) e.trigger = 'Choose the sensor this rule watches.';
  const needsNumber = !(detection && d.kind === 'threshold');
  if (needsNumber && (d.threshold === null || !Number.isFinite(d.threshold))) {
    e.threshold = d.kind === 'no_data' ? 'Enter how many minutes without data.' : d.kind === 'spike' ? 'Enter the percent change.' : 'Enter a number.';
  }
  if (d.action !== 'notify' && !d.actionDevice) e.actionDevice = `Choose the device to turn ${d.action === 'turn_on' ? 'on' : 'off'}.`;
  if (d.action === 'notify' && d.methods.length === 0) e.methods = 'Choose at least one way to be notified.';
  return e;
}

/** The server needs a name; use the sentence when the person leaves it empty. */
export function ruleName(d: RuleDraft, sentence: string): string {
  return d.name.trim() || sentence;
}

/** The stored fields an edit may rewrite. */
export interface StoredRule {
  triggerDevice?: string | null;
  condition?: string | null;
  action?: string | null;
  actionDevice?: string | null;
  actionParameters?: string | null;
}

export interface StoredParts {
  condition: string;
  action: string;
  actionDevice: string;
  actionParameters: string;
}

/** Did the person change anything that goes into the condition? */
export function conditionTouched(d: RuleDraft, original: StoredRule & { name?: string }): boolean {
  const o = draftFromRule(original);
  return d.triggerDevice !== o.triggerDevice || d.kind !== o.kind || d.operator !== o.operator || d.threshold !== o.threshold;
}

export function actionTouched(d: RuleDraft, original: StoredRule & { name?: string }): boolean {
  const o = draftFromRule(original);
  return d.action !== o.action || (d.action !== 'notify' && d.actionDevice !== o.actionDevice);
}

function parseObject(json: string | null | undefined): Record<string, unknown> {
  try {
    const v = JSON.parse(json || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * The condition, action and parameters to save. Anything the person did not touch is
 * sent back exactly as stored, so editing a name never rewrites the rule.
 */
export function buildStored(d: RuleDraft, original: StoredRule | null, detection: boolean): StoredParts {
  const notify = d.action === 'notify';

  const detect = detection && d.kind === 'threshold';
  const rebuilt = serializeCondition(d.kind, detect ? '>' : d.operator, detect ? 0 : (d.threshold ?? 0));
  const condition = original && !conditionTouched(d, original) ? (original.condition ?? rebuilt) : rebuilt;

  let action: string;
  let actionDevice: string;
  const actionChanged = !original || actionTouched(d, original);
  if (original && !actionChanged) {
    action = original.action ?? '';
    actionDevice = original.actionDevice ?? '';
  } else if (notify) {
    // Keep a notify rule's own spelling (health checks use "sensor_offline"); a switched rule gets the standard one.
    const wasNotify = !!original && actionOf(original.action) === 'notify';
    action = wasNotify ? (original!.action ?? 'SystemAlert') : 'SystemAlert';
    actionDevice = wasNotify ? (original!.actionDevice ?? 'System') : 'System';
  } else {
    action = d.action === 'turn_on' ? 'TurnOn' : 'TurnOff';
    actionDevice = d.actionDevice;
  }

  let actionParameters: string;
  if (!original) {
    actionParameters = JSON.stringify({ notificationMethods: notify ? d.methods : [] });
  } else {
    const obj = parseObject(original.actionParameters);
    const before = methodsOf(original.actionParameters);
    let changed = false;
    if (notify) {
      const same = before.length === d.methods.length && d.methods.every(m => before.includes(m));
      if (!same && !(before.length === 0 && d.methods.length === 1 && d.methods[0] === 'web')) {
        obj['notificationMethods'] = d.methods;
        changed = true;
      }
    } else if (actionChanged && 'notificationMethods' in obj) {
      obj['notificationMethods'] = [];
      changed = true;
    }
    actionParameters = changed ? JSON.stringify(obj) : (original.actionParameters ?? '{}');
  }

  return { condition, action, actionDevice, actionParameters };
}
