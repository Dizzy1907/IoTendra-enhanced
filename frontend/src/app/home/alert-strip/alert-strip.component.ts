import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent, IconComponent } from '../../ui';

export interface HomeAlert {
  /** Device id of the sensor raising it. */
  id: string;
  kind: 'smoke' | 'leak' | 'motion';
  /** Where, e.g. "Kitchen" or the sensor name when it has no room. */
  place: string;
}

const TEXT: Record<HomeAlert['kind'], string> = {
  smoke: 'Smoke detected',
  leak: 'Water leak detected',
  motion: 'Motion detected',
};

/** One row per active smoke, leak or motion sensor, each with its own Dismiss. */
@Component({
  selector: 'app-alert-strip',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="list" aria-label="Alerts">
      @for (a of alerts(); track a.id) {
        <li class="alert" [attr.data-kind]="a.kind">
          <ui-icon [name]="a.kind" [size]="20" />
          <span class="text"><strong>{{ text[a.kind] }}</strong> in {{ a.place }}</span>
          <button ui-button variant="ghost" type="button" class="dismiss" (click)="dismiss.emit(a.id)" [attr.aria-label]="'Dismiss: ' + text[a.kind] + ' in ' + a.place">
            Dismiss
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .alert {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 48px;
      padding: 6px 6px 6px 14px;
      border: var(--border-w) solid var(--alert);
      border-radius: var(--radius-control);
      background: var(--alert-tint);
      color: var(--alert-ink);
    }
    .alert[data-kind='motion'] {
      border-color: var(--warning);
      background: var(--warning-tint);
      color: var(--warning-ink);
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    strong {
      font-weight: var(--weight-semibold);
    }
    .dismiss {
      color: inherit;
    }
  `,
})
export class AlertStripComponent {
  readonly alerts = input.required<HomeAlert[]>();
  readonly dismiss = output<string>();
  protected readonly text = TEXT;
}
