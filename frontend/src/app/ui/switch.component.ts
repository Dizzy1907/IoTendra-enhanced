import { ChangeDetectionStrategy, Component, booleanAttribute, input, model, output } from '@angular/core';
import { IconComponent } from './icon.component';

/**
 * On/off switch. `<ui-switch [(checked)]="on">Ceiling light</ui-switch>`.
 * Projected text is the visible label; without it pass `label` for screen readers.
 * State is never colour alone: the knob moves, gains a check mark, and the track fills
 * (colorblind mode also prints "On"/"Off").
 * `lamp` is for lights (always amber); `accent` follows the chosen accent.
 */
@Component({
  selector: 'ui-switch',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-variant]': 'variant()',
    '[class.is-on]': 'checked()',
    '[class.is-disabled]': 'disabled()',
  },
  template: `
    <label class="row">
      <button
        type="button"
        role="switch"
        class="track"
        [attr.aria-checked]="checked()"
        [attr.aria-label]="label() || null"
        [disabled]="disabled()"
        (click)="toggle()"
      >
        <span class="knob">
          @if (checked()) {
            <ui-icon name="check" [size]="12" />
          }
        </span>
      </button>
      <span class="text"><ng-content /></span>
      <span class="state" aria-hidden="true">{{ checked() ? 'On' : 'Off' }}</span>
    </label>
  `,
  styles: `
    :host {
      display: inline-flex;
      --track-on: var(--accent-strong);
    }
    :host([data-variant='lamp']) {
      --track-on: var(--lamp);
    }

    .row {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
    }
    .text:empty {
      display: none;
    }
    .text {
      color: var(--ink);
    }

    .track {
      position: relative;
      flex: none;
      width: 44px;
      height: 26px;
      padding: 0;
      border: var(--border-w) solid var(--wall);
      border-radius: var(--radius-chip);
      background: var(--surface-2);
      cursor: pointer;
      transition: background-color var(--dur-med) var(--ease), border-color var(--dur-med) var(--ease);
    }
    @media (pointer: coarse) {
      .track::after { content: ''; position: absolute; inset: -10px -4px; }
    }
    .knob {
      position: absolute;
      top: 50%;
      left: 3px;
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      /* Off: muted knob, visible on the track in both modes (>= 3:1). On: surface knob with a check. */
      background: var(--muted);
      border: var(--border-w) solid var(--muted);
      transform: translate(0, -50%);
      transition: transform var(--dur-med) var(--ease);
    }

    :host(.is-on) .track {
      background: var(--track-on);
      border-color: var(--track-on);
    }
    :host(.is-on) .knob {
      transform: translate(18px, -50%);
      background: var(--surface);
      border-color: var(--surface);
      color: var(--ink);
    }

    .state {
      display: none;
      min-width: 2.2em;
      color: var(--muted);
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
    }
    :host-context([data-cb='on']) .state {
      display: inline;
    }
    :host(.is-on) .state {
      color: var(--ink);
    }

    :host(.is-disabled) .row,
    :host(.is-disabled) .track {
      cursor: not-allowed;
    }
    :host(.is-disabled) .row {
      opacity: 0.5;
    }
  `,
})
export class SwitchComponent {
  readonly checked = model(false);
  readonly disabled = input(false);
  readonly variant = input<'lamp' | 'accent'>('accent');
  /** Accessible name when there is no visible projected label. */
  readonly label = input('');
  /** The switch never flips itself: a tap only emits `press`, and `checked` shows what the parent knows is true. */
  readonly confirmed = input(false, { transform: booleanAttribute });
  readonly press = output<void>();

  protected toggle(): void {
    if (this.disabled()) return;
    if (this.confirmed()) this.press.emit();
    else this.checked.update(v => !v);
  }
}
