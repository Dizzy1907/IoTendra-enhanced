import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { ButtonComponent, IconComponent } from '../ui';
import { StackItem, TIER_LABEL, Tier } from './notification-tier';

/**
 * Notifications that need attention, in the bottom corner of the screen, as one card.
 * Closed: the most urgent one, with one card peeking out behind it and a "+N" count when there are more.
 * Press anywhere on it and the card grows upwards to hold the rest (nearest to the front = next most urgent),
 * rows sliding in one after the other. Press the front card again, or Collapse, to fold it back.
 * Pressing a row opens the full notification list. Tiers are named in words and shown with an icon, never colour alone.
 */
@Component({
  selector: 'app-notification-stack',
  standalone: true,
  imports: [ButtonComponent, IconComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'collapse()', '[class.is-away]': 'away()' },
  template: `
    @if (items().length) {
      <section class="stack" [class.is-open]="open()" aria-label="Notifications that need attention">
        <span class="sr" role="status" aria-live="polite">{{ announce() }}</span>

        @if (many()) {
          <span class="layer" aria-hidden="true"></span>
        }

        <div class="sheet" [class.is-alarm]="front().tier === 'critical'">
          <div class="extra" [attr.inert]="open() ? null : ''">
            <div class="extra-inner">
              <header class="head">
                <h2 class="head-title">Needs attention <span class="head-count num">{{ items().length }}</span></h2>
                <button ui-button variant="ghost" type="button" (click)="dismissAll.emit()">Dismiss all</button>
                <button ui-button variant="ghost" icon-only type="button" aria-label="Collapse" (click)="collapse()">
                  <ui-icon name="chevron" [size]="18" class="down" />
                </button>
              </header>
              <ul class="scroll" #scroll>
                @for (n of rest(); track n.id; let i = $index) {
                  <li class="row" [attr.data-tier]="n.tier" [style.--d]="rest().length - 1 - i">
                    <button type="button" class="hit" (click)="openList.emit()">
                      <span class="badge" aria-hidden="true"><ui-icon [name]="iconFor(n.tier)" [size]="14" /></span>
                      <span class="text">
                        <span class="title">{{ n.title }}</span>
                        <span class="msg">{{ n.message }}</span>
                        <span class="meta"><span class="tone">{{ label(n.tier) }}</span> · {{ n.time }}</span>
                      </span>
                    </button>
                    <button ui-button variant="ghost" icon-only type="button" class="x" [attr.aria-expanded]="snoozing() === n.key" [attr.aria-label]="'Snooze ' + n.title" (click)="toggleSnooze(n)">
                      <ui-icon name="clock" [size]="16" />
                    </button>
                    <button ui-button variant="ghost" icon-only type="button" class="x" [attr.aria-label]="'Dismiss ' + n.title" (click)="dismiss.emit(n)">
                      <ui-icon name="close" [size]="16" />
                    </button>
                    <ng-container *ngTemplateOutlet="snz; context: { $implicit: n }" />
                  </li>
                }
              </ul>
            </div>
          </div>

          <div class="front" [attr.data-tier]="front().tier">
            <button
              type="button"
              class="hit"
              [attr.aria-expanded]="many() ? open() : null"
              (click)="many() ? toggle() : openList.emit()"
            >
              <span class="badge" aria-hidden="true"><ui-icon [name]="iconFor(front().tier)" [size]="14" /></span>
              <span class="text">
                <span class="title">{{ front().title }}</span>
                <span class="msg">{{ front().message }}</span>
                <span class="meta"><span class="tone">{{ label(front().tier) }}</span> · {{ front().time }}</span>
              </span>
              @if (many()) {
                <span class="count">
                  <span class="num">+{{ items().length - 1 }}</span>
                  <ui-icon name="chevron" [size]="14" class="chev" />
                </span>
              }
            </button>
            <button ui-button variant="ghost" icon-only type="button" class="x" [attr.aria-expanded]="snoozing() === front().key" [attr.aria-label]="'Snooze ' + front().title" (click)="toggleSnooze(front())">
              <ui-icon name="clock" [size]="16" />
            </button>
            <button ui-button variant="ghost" icon-only type="button" class="x" [attr.aria-label]="'Dismiss ' + front().title" (click)="dismiss.emit(front())">
              <ui-icon name="close" [size]="16" />
            </button>
            <ng-container *ngTemplateOutlet="snz; context: { $implicit: front() }" />
          </div>
        </div>
      </section>
    }

    <ng-template #snz let-n>
      <div class="srow" [class.is-open]="snoozing() === n.key" [attr.inert]="snoozing() === n.key ? null : ''">
        <div class="srow-in">
          <span class="sask">Hide this for</span>
          <button ui-button variant="secondary" type="button" (click)="snoozeFor(n, 1)">1 hour</button>
          <button ui-button variant="secondary" type="button" (click)="snoozeFor(n, 24)">Until tomorrow</button>
          <button ui-button variant="secondary" type="button" (click)="snoozeFor(n, 168)">A week</button>
        </div>
      </div>
    </ng-template>
  `,
  styles: `
    :host {
      position: fixed;
      z-index: 55;
      right: 16px;
      bottom: 24px;
      width: min(380px, calc(100vw - 32px));
      font-family: var(--font);
      pointer-events: none;
      transition: opacity 360ms var(--ease), transform 480ms var(--ease), visibility 0s;
    }
    :host(.is-away) {
      opacity: 0;
      transform: translateY(16px);
      visibility: hidden;
      transition: opacity 360ms var(--ease), transform 480ms var(--ease), visibility 0s linear 480ms;
    }
    @media (max-width: 899.98px) {
      :host { bottom: calc(var(--tabs-h, 64px) + 12px + env(safe-area-inset-bottom)); }
    }
    .stack { position: relative; pointer-events: auto; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

    /* Tier tones, used by both the front card and the rows. */
    [data-tier='critical'] { --soft: var(--alert); --on-soft: #fff; --tone: var(--alert-ink); }
    [data-tier='important'] { --soft: var(--alert-tint); --on-soft: var(--alert-ink); --tone: var(--alert-ink); }
    [data-tier='notice'] { --soft: var(--accent-fill); --on-soft: var(--accent-ink); --tone: var(--accent-ink); }

    /* ---- The card ---- */
    .sheet {
      position: relative;
      z-index: 1;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-tile);
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-overlay);
      overflow: hidden;
      animation: rise var(--dur-med) var(--ease);
    }
    .sheet.is-alarm { animation: rise var(--dur-med) var(--ease), ring 2.6s ease-in-out infinite; }

    /* One card behind the front one, just a sliver above it; it sinks into the card when it opens. */
    .stack:has(.layer) { padding-top: 7px; }
    .layer {
      position: absolute;
      left: 10px;
      right: 10px;
      top: 0;
      height: 24px;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-tile);
      background: var(--surface-2);
      box-shadow: var(--shadow-overlay);
      transition: opacity 390ms var(--ease), transform 510ms var(--ease);
    }
    .is-open .layer { opacity: 0; transform: translateY(7px); }

    .front, .row { position: relative; display: flex; flex-wrap: wrap; align-items: stretch; }
    .hit { min-width: 0; }
    .srow { flex: 1 0 100%; display: grid; grid-template-rows: 0fr; transition: grid-template-rows 360ms var(--ease); }
    .srow.is-open { grid-template-rows: 1fr; }
    .srow-in { min-height: 0; overflow: hidden; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 16px; }
    .srow.is-open .srow-in { padding-bottom: 10px; }
    .sask { flex: 1 0 100%; color: var(--muted); font-size: var(--text-xs); }
    .front { transition: background-color 390ms var(--ease), border-color 390ms var(--ease); border-top: var(--border-w) solid transparent; }
    .is-open .front { border-top-color: var(--line); }
    .front[data-tier='critical'] { background: var(--alert-tint); color: var(--alert-ink); }
    .front[data-tier='critical'] .msg, .front[data-tier='critical'] .meta { color: var(--alert-ink); }

    /* The whole row is the button; only the X is separate. */
    .hit {
      all: unset;
      box-sizing: border-box;
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 11px 4px 11px 16px;
      cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease);
    }
    .hit:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); }
    .hit:active { background: color-mix(in srgb, var(--ink) 9%, transparent); }
    .hit:focus-visible { outline: var(--focus-w) solid var(--focus); outline-offset: -3px; border-radius: var(--radius-tile); }
    .x { flex: none; align-self: flex-start; margin: 8px 8px 0 0; color: var(--muted); }
    .front[data-tier='critical'] .x { color: var(--alert-ink); }

    .badge { flex: none; display: grid; place-items: center; width: 24px; height: 24px; margin-top: 1px; border-radius: 50%; background: var(--soft); color: var(--on-soft); }
    .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .title { font-weight: var(--weight-semibold); line-height: 1.3; }
    .msg { color: var(--muted); font-size: var(--text-sm); line-height: 1.4; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .meta { margin-top: 2px; color: var(--muted); font-size: var(--text-xs); }
    .tone { color: var(--tone); font-weight: var(--weight-semibold); }
    .count { flex: none; display: inline-flex; align-items: center; gap: 2px; align-self: center; padding: 2px 6px 2px 10px; border-radius: var(--radius-chip); background: var(--surface-2); color: var(--ink); font-size: var(--text-xs); font-weight: var(--weight-semibold); }
    .front[data-tier='critical'] .count { background: color-mix(in srgb, var(--alert) 14%, var(--surface)); }
    .chev { transform: rotate(-90deg); transition: transform 510ms var(--ease); }
    .is-open .chev { transform: rotate(90deg); }
    .down { transform: rotate(90deg); }

    /* ---- The part that unfolds above the front card ---- */
    .extra {
      display: grid;
      grid-template-rows: 0fr;
      opacity: 0;
      visibility: hidden;
      transition: grid-template-rows 540ms var(--ease), opacity 300ms var(--ease), visibility 0s linear 540ms;
    }
    .is-open .extra {
      grid-template-rows: 1fr;
      opacity: 1;
      visibility: visible;
      transition: grid-template-rows 540ms var(--ease), opacity 420ms var(--ease) 60ms, visibility 0s;
    }
    .extra-inner { min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
    .head { flex: none; display: flex; align-items: center; gap: 2px; padding: 6px 8px 6px 16px; border-bottom: var(--border-w) solid var(--line); }
    .head-title { flex: 1; margin: 0; font-size: var(--text-md); font-weight: var(--weight-semibold); }
    .head-count { margin-left: 6px; padding: 1px 8px; border-radius: var(--radius-chip); background: var(--surface-2); color: var(--muted); font-size: var(--text-xs); font-weight: var(--weight-regular); }
    .scroll { margin: 0; padding: 0; list-style: none; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; max-height: min(70vh, 600px); }
    .scroll::-webkit-scrollbar { display: none; }
    .row { border-bottom: var(--border-w) solid var(--line); opacity: 0; transform: translateY(14px); transition: opacity 360ms var(--ease), transform 480ms var(--ease); }
    /* Rows next to the front card arrive first. */
    .is-open .row { opacity: 1; transform: none; transition-delay: calc(var(--d) * 70ms + 120ms); }
    .row[data-tier='critical'] { background: var(--alert-tint); color: var(--alert-ink); }
    .row[data-tier='critical'] .msg, .row[data-tier='critical'] .meta, .row[data-tier='critical'] .x { color: var(--alert-ink); }

    @keyframes rise { from { transform: translateY(8px); opacity: 0; } }
    @keyframes ring { 50% { box-shadow: var(--shadow-overlay), 0 0 0 5px color-mix(in srgb, var(--alert) 26%, transparent); } }
    @media (prefers-reduced-motion: reduce) {
      /* Reduced motion: no sliding or pulsing, but the card still opens and fades smoothly. */
      :host, .sheet { animation: none !important; }
      :host(.is-away) { transform: none; }
      .row { transform: none; }
      .layer, .chev { transition: none; }
    }
  `,
})
export class NotificationStackComponent {
  /** Already sorted, most urgent first. */
  readonly items = input.required<StackItem[]>();
  /** The full list is open on the same side: slide out of its way. */
  readonly away = input(false);
  readonly dismiss = output<StackItem>();
  /** Hide this card for a number of hours. */
  readonly snooze = output<{ item: StackItem; hours: number }>();
  protected readonly snoozing = signal<string | null>(null);
  readonly dismissAll = output<void>();
  /** A card or row was pressed: show the full notification list. */
  readonly openList = output<void>();

  protected readonly expanded = signal(false);
  protected readonly many = computed(() => this.items().length > 1);
  protected readonly open = computed(() => this.expanded() && this.many());
  protected readonly front = computed(() => this.items()[0]);
  /** Everything behind the front card, next most urgent first (rendered upwards from the front). */
  protected readonly rest = computed(() => this.items().slice(1).reverse());
  protected readonly announce = computed(() => {
    const n = this.items().length;
    const f = this.front();
    return n ? `${n} ${n === 1 ? 'notification needs' : 'notifications need'} attention. ${TIER_LABEL[f.tier]}: ${f.title}. ${f.message}` : '';
  });
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroll');

  constructor() {
    // Fold back by itself once there is nothing left to unfold.
    effect(() => { if (this.items().length < 2) this.expanded.set(false); }, { allowSignalWrites: true });
  }

  protected label(tier: Tier): string {
    return TIER_LABEL[tier];
  }

  protected iconFor(tier: Tier): 'alert' | 'warning' {
    return tier === 'notice' ? 'warning' : 'alert';
  }

  protected toggle(): void {
    if (this.open()) {
      this.collapse();
      return;
    }
    this.expanded.set(true);
    // Start at the bottom, next to the front card.
    const el = this.scroller()?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }

  protected toggleSnooze(n: StackItem): void {
    this.snoozing.update(k => (k === n.key ? null : n.key));
  }

  protected snoozeFor(item: StackItem, hours: number): void {
    this.snoozing.set(null);
    this.snooze.emit({ item, hours });
  }

  protected collapse(): void {
    this.expanded.set(false);
  }
}
