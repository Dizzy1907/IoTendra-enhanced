import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterRenderEffect, inject, input } from '@angular/core';
import { IconComponent } from './icon.component';

let nextId = 0;

/**
 * Label + projected control + hint/error.
 * `<ui-field label="Room name" [error]="nameError"><input [(ngModel)]="name" /></ui-field>`
 * Wires id, aria-describedby and aria-invalid onto the projected input/select/textarea.
 * Errors show an icon and text, not only a red border.
 */
@Component({
  selector: 'ui-field',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Unscoped so the projected native control can be styled; every rule is under `ui-field`.
  encapsulation: ViewEncapsulation.None,
  host: { '[class.has-error]': '!!error()', '[class.quiet]': 'quiet()' },
  template: `
    <label class="ui-field-label" [attr.for]="controlId">{{ label() }}</label>
    <ng-content />
    @if (error()) {
      <p class="ui-field-error" [id]="msgId"><ui-icon name="warning" [size]="16" />{{ error() }}</p>
    } @else if (hint()) {
      <p class="ui-field-hint" [id]="msgId">{{ hint() }}</p>
    }
  `,
  styles: `
    ui-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    /* Label kept for screen readers, hidden for the eye (repeated rows say it once elsewhere). */
    ui-field.quiet .ui-field-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    ui-field .ui-field-label {
      color: var(--ink);
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
    }
    ui-field :is(input, select, textarea):where(:not([type='checkbox'], [type='radio'])) {
      width: 100%;
      min-height: 36px;
      padding: 7px 12px;
      /* 1px --control-line: >= 3:1 boundary that still reads as a light line (2px in colorblind mode). */
      border: var(--control-w, 1px) solid var(--control-line);
      border-radius: var(--radius-control);
      background: var(--surface-2);
      color: var(--ink);
      font: inherit;
      font-size: var(--text-sm);
      transition: border-color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
    }
    :root[data-cb='on'] ui-field {
      --control-w: 2px;
    }
    ui-field textarea {
      min-height: 88px;
      resize: vertical;
    }
    ui-field :is(input, select, textarea)::placeholder {
      color: var(--muted);
      opacity: 1;
    }
    ui-field :is(input, select, textarea):hover {
      border-color: var(--muted);
    }
    ui-field :is(input, select, textarea):focus {
      background: var(--surface);
      border-color: var(--muted);
    }
    ui-field :is(input, select, textarea):focus-visible {
      outline-offset: 0;
    }
    ui-field :is(input, select, textarea):disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    ui-field.has-error :is(input, select, textarea) {
      border-color: var(--alert);
    }
    ui-field .ui-field-hint,
    ui-field .ui-field-error {
      margin: 0;
      font-size: var(--text-xs);
    }
    ui-field .ui-field-hint {
      color: var(--muted);
    }
    ui-field .ui-field-error {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      color: var(--alert-ink);
      font-weight: var(--weight-medium);
    }
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly error = input<string | null | undefined>('');
  readonly hint = input('');
  /** Hide the label visually; it stays for screen readers. */
  readonly quiet = input(false, { transform: (v: unknown) => v === '' || v === true });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ownId = `ui-field-${nextId++}`;
  protected controlId = this.ownId;
  protected readonly msgId = `${this.ownId}-msg`;

  constructor() {
    afterRenderEffect(() => {
      const hasError = !!this.error();
      const hasMsg = hasError || !!this.hint();
      const control = this.host.nativeElement.querySelector<HTMLElement>('input, select, textarea');
      if (!control) return;
      if (control.id) this.controlId = control.id;
      else control.id = this.controlId;
      const label = this.host.nativeElement.querySelector('.ui-field-label');
      label?.setAttribute('for', control.id);
      // Merge with any ids the page set itself; only add/remove our own message id.
      const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== this.msgId);
      if (hasMsg) ids.push(this.msgId);
      if (ids.length) control.setAttribute('aria-describedby', ids.join(' '));
      else control.removeAttribute('aria-describedby');
      if (hasError) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    });
  }
}
