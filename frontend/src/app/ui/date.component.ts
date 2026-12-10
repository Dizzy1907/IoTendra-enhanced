import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, forwardRef, inject, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from './icon.component';
import { MONTHS, WEEKDAYS, addDays, fromIso, monthGrid, shown, toIso } from './date-grid';

/**
 * A date field with our own calendar, so it looks the same everywhere and follows the accent colour.
 * `<ui-field label="From"><ui-date [(ngModel)]="from" /></ui-field>`; the value is "yyyy-mm-dd" or "".
 * Press the field or the icon to open; arrows move by day or week, Enter picks, Esc closes.
 */
@Component({
  selector: 'ui-date',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateComponent), multi: true }],
  template: `
    <div class="wrap">
      <input type="text" readonly placeholder="Pick a date" aria-haspopup="dialog" [attr.aria-expanded]="open()" [value]="text()" [disabled]="disabled()" (click)="toggle()" (keydown.enter)="toggle(); $event.preventDefault()" (keydown.arrowDown)="show(); $event.preventDefault()" />
      <ui-icon name="calendar" [size]="16" class="icon" aria-hidden="true" />
      @if (open()) {
        <div class="pop" role="dialog" aria-label="Choose a date" (keydown)="keys($event)">
          <div class="bar">
            <button type="button" class="nav" aria-label="Previous month" (click)="step(-1)"><ui-icon name="chevron" [size]="16" class="prev" /></button>
            <span class="month" aria-live="polite">{{ monthName() }} {{ year() }}</span>
            <button type="button" class="nav" aria-label="Next month" (click)="step(1)"><ui-icon name="chevron" [size]="16" /></button>
          </div>
          <div class="grid" role="grid">
            @for (w of weekdays; track w) { <span class="wd" aria-hidden="true">{{ w }}</span> }
            @for (c of cells(); track c.iso) {
              <button
                type="button"
                class="day"
                [class.out]="!c.inMonth"
                [class.today]="c.iso === today"
                [class.picked]="c.iso === value()"
                [attr.aria-pressed]="c.iso === value()"
                [attr.aria-current]="c.iso === today ? 'date' : null"
                [attr.data-iso]="c.iso"
                [tabindex]="c.iso === focusIso() ? 0 : -1"
                (click)="pick(c.iso)"
              >{{ c.day }}</button>
            }
          </div>
          <div class="foot">
            <button type="button" class="link" (click)="pick('')">Clear</button>
            <button type="button" class="link" (click)="pick(today)">Today</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; position: relative; }
    .wrap { position: relative; }
    input { cursor: pointer; padding-right: 36px !important; }
    .icon { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
    .pop {
      position: absolute; z-index: 60; top: calc(100% + 6px); left: 0; width: 288px; padding: 12px;
      border: var(--border-w) solid var(--line); border-radius: var(--radius-tile);
      background: var(--surface); color: var(--ink); box-shadow: var(--shadow-overlay);
      transform-origin: top left; animation: pop var(--dur-fast) var(--ease) both;
    }
    .bar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .month { font-weight: var(--weight-semibold); }
    .nav { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 32px; height: 32px; border-radius: var(--radius-control); color: var(--muted); cursor: pointer; }
    .nav:hover { background: var(--surface-2); color: var(--ink); }
    .nav:focus-visible, .day:focus-visible, .link:focus-visible { outline: var(--focus-w) solid var(--focus); outline-offset: 1px; }
    .prev { transform: rotate(180deg); }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
    .wd { padding: 4px 0; text-align: center; color: var(--muted); font-size: var(--text-xs); }
    .day {
      all: unset; box-sizing: border-box; display: grid; place-items: center; height: 36px;
      border-radius: var(--radius-control); font-size: var(--text-sm); font-variant-numeric: tabular-nums; cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
    }
    .day:hover { background: var(--surface-2); }
    .day.out { color: var(--muted); opacity: 0.55; }
    .day.today { box-shadow: inset 0 0 0 var(--border-w) var(--focus); }
    .day.picked { background: var(--accent-fill); color: var(--accent-ink); font-weight: var(--weight-semibold); box-shadow: inset 0 0 0 var(--border-w) var(--focus); opacity: 1; }
    .foot { display: flex; justify-content: space-between; margin-top: 8px; padding-top: 8px; border-top: var(--border-w) solid var(--line); }
    .link { all: unset; padding: 6px 8px; border-radius: var(--radius-control); color: var(--accent-ink); font-size: var(--text-sm); font-weight: var(--weight-medium); cursor: pointer; }
    .link:hover { background: var(--accent-fill); }
    @media (pointer: coarse) { .day { height: 44px; } .nav { width: 44px; height: 44px; } }
    @keyframes pop { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }
  `,
})
export class DateComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly weekdays = WEEKDAYS;
  protected readonly today = (() => { const n = new Date(); return toIso(n.getFullYear(), n.getMonth(), n.getDate()); })();
  protected readonly value = signal('');
  protected readonly open = signal(false);
  protected readonly disabled = signal(false);
  /** The month on screen, and the day the arrow keys are on. */
  protected readonly focusIso = signal(this.today);
  private readonly view = computed(() => fromIso(this.focusIso()) ?? fromIso(this.today)!);
  protected readonly year = computed(() => this.view().y);
  protected readonly monthName = computed(() => MONTHS[this.view().m]);
  protected readonly cells = computed(() => monthGrid(this.view().y, this.view().m));
  protected readonly text = computed(() => shown(this.value()));

  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(v: string | null): void { this.value.set(fromIso(v ?? '') ? v! : ''); }
  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(d: boolean): void { this.disabled.set(d); }

  protected toggle(): void { if (this.open()) this.close(); else this.show(); }

  protected show(): void {
    if (this.disabled()) return;
    this.focusIso.set(this.value() || this.today);
    this.open.set(true);
    this.focusDay();
  }

  private close(): void {
    this.open.set(false);
    this.onTouched();
    this.host.nativeElement.querySelector('input')?.focus();
  }

  protected step(months: number): void {
    const v = this.view();
    const d = new Date(v.y, v.m + months, 1);
    this.focusIso.set(toIso(d.getFullYear(), d.getMonth(), 1));
  }

  protected pick(iso: string): void {
    this.value.set(iso);
    this.onChange(iso);
    this.close();
  }

  protected keys(e: KeyboardEvent): void {
    const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key === 'Escape') { e.stopPropagation(); this.close(); return; }
    if (!(e.target as HTMLElement).classList.contains('day') || !(e.key in by)) return;
    e.preventDefault();
    this.focusIso.set(addDays(this.focusIso(), by[e.key]));
    this.focusDay();
  }

  private focusDay(): void {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`.day[data-iso="${this.focusIso()}"]`)?.focus());
  }

  @HostListener('document:click', ['$event'])
  protected outside(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) { this.open.set(false); this.onTouched(); }
  }
}
