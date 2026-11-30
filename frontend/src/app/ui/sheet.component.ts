import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from './button.component';
import { IconComponent } from './icon.component';
import { restoreFocus, trapTab } from './focus';

let nextId = 0;

/**
 * Side panel from 900 px up (page stays usable beside it), bottom sheet below
 * (modal: scrim, focus kept inside). Escape and the close button emit `close`;
 * the parent sets `open` to false. Focus moves in on open and back to the opener on close.
 */
@Component({
  selector: 'ui-sheet',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocKey($event)',
  },
  template: `
    @if (open()) {
      @if (narrow()) {
        <div class="scrim" (click)="close.emit()"></div>
      }
      <section
        #panel
        class="panel"
        role="dialog"
        tabindex="-1"
        [attr.aria-modal]="narrow() ? 'true' : null"
        [attr.aria-labelledby]="heading() ? headingId : null"
        [attr.aria-label]="heading() ? null : label() || null"
        (keydown)="onPanelKey($event)"
      >
        <header class="head">
          @if (narrow()) {
            <span class="grip" aria-hidden="true"></span>
          }
          @if (heading()) {
            <h2 class="title" [id]="headingId">{{ heading() }}</h2>
          }
          <button ui-button class="close" variant="ghost" icon-only type="button" aria-label="Close" (click)="close.emit()">
            <ui-icon name="close" />
          </button>
        </header>
        <div class="content"><ng-content /></div>
      </section>
    }
  `,
  styles: `
    :host {
      display: contents;
      /* Light: soft ink dim. Dark: page colour, so the scrim darkens instead of greying. */
      --scrim: color-mix(in srgb, var(--ink) 28%, transparent);
    }
    :host-context([data-mode='dark']) {
      --scrim: color-mix(in srgb, var(--bg) 72%, transparent);
    }
    .scrim {
      position: fixed;
      inset: 0;
      z-index: 40;
      background: var(--scrim);
      animation: fade var(--dur-med) var(--ease);
    }
    .panel {
      position: fixed;
      z-index: 41;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      color: var(--ink);
      font-family: var(--font);
      outline: none;
    }
    .head {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 12px 12px 20px;
      border-bottom: var(--border-w) solid var(--line);
    }
    .title {
      flex: 1;
      min-width: 0;
      font-size: var(--text-lg);
    }
    .close {
      margin-left: auto;
    }
    .content {
      flex: 1;
      overflow: auto;
      padding: 20px;
      overscroll-behavior: contain;
    }

    /* Side panel */
    @media (min-width: 900px) {
      .panel {
        top: var(--sheet-top, 0px);
        right: 0;
        bottom: 0;
        width: min(440px, 100vw);
        border-left: var(--border-w) solid var(--line);
        animation: from-right var(--dur-med) var(--ease);
      }
    }

    /* Bottom sheet */
    @media (max-width: 899.98px) {
      .panel {
        left: 0;
        right: 0;
        bottom: 0;
        max-height: 88dvh;
        border-radius: var(--radius-tile) var(--radius-tile) 0 0;
        box-shadow: var(--shadow-overlay);
        animation: from-bottom var(--dur-med) var(--ease);
      }
      .head {
        padding-top: 22px;
      }
      .grip {
        position: absolute;
        top: 8px;
        left: 50%;
        width: 36px;
        height: 4px;
        margin-left: -18px;
        border-radius: var(--radius-chip);
        background: var(--wall);
      }
    }

    @keyframes from-right {
      from { transform: translateX(24px); opacity: 0; }
    }
    @keyframes from-bottom {
      from { transform: translateY(32px); opacity: 0; }
    }
    @keyframes fade {
      from { opacity: 0; }
    }
  `,
})
export class SheetComponent {
  readonly open = input(false);
  /** Visible title of the panel. */
  readonly heading = input('');
  /** Accessible name when there is no heading. */
  readonly label = input('');
  readonly close = output<void>();

  protected readonly headingId = `ui-sheet-${nextId++}`;
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly injector = inject(Injector);

  private readonly media = window.matchMedia('(max-width: 899.98px)');
  protected readonly narrow = signal(this.media.matches);
  private opener: Element | null = null;

  constructor() {
    const onMedia = (e: MediaQueryListEvent) => this.narrow.set(e.matches);
    this.media.addEventListener('change', onMedia);
    inject(DestroyRef).onDestroy(() => {
      this.media.removeEventListener('change', onMedia);
      if (this.open()) restoreFocus(this.opener);
    });

    let wasOpen = false;
    effect(() => {
      const isOpen = this.open();
      untracked(() => {
        if (isOpen && !wasOpen) {
          this.opener = document.activeElement;
          afterNextRender(() => this.focusIn(), { injector: this.injector });
        } else if (!isOpen && wasOpen) {
          restoreFocus(this.opener);
          this.opener = null;
        }
        wasOpen = isOpen;
      });
    });
  }

  private focusIn(): void {
    // The panel itself takes focus so its name is announced; Tab then reaches Close and the content.
    this.panel()?.nativeElement.focus();
  }

  protected onDocKey(e: KeyboardEvent): void {
    if (!this.open() || e.key !== 'Escape' || e.defaultPrevented) return;
    // A dialog opened on top handles its own Escape.
    if ((e.target as Element | null)?.closest?.('dialog')) return;
    e.preventDefault();
    this.close.emit();
  }

  protected onPanelKey(e: KeyboardEvent): void {
    if (this.narrow()) trapTab(e.currentTarget as HTMLElement, e);
  }
}
