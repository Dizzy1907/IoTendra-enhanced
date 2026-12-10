import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from './button.component';
import { IconComponent, IconName } from './icon.component';

/**
 * Empty state with one way forward.
 * `<ui-empty message="No scenes yet. A scene sets several devices at once." actionLabel="Add scene" (action)="create()" />`
 */
@Component({
  selector: 'ui-empty',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (icon()) {
      <ui-icon class="mark" [name]="icon()!" [size]="24" />
    }
    <p class="msg">{{ message() }}</p>
    @if (actionLabel()) {
      <button ui-button variant="primary" type="button" (click)="action.emit()"><ui-icon name="plus" /> {{ actionLabel() }}</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 32px 16px;
      text-align: center;
    }
    .mark {
      color: var(--muted);
    }
    .msg {
      max-width: 40ch;
      color: var(--muted);
    }
  `,
})
export class EmptyComponent {
  readonly message = input.required<string>();
  readonly actionLabel = input('');
  readonly icon = input<IconName | null>(null);
  readonly action = output<void>();
}
