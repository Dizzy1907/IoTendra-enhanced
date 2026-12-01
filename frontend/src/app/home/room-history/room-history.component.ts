import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Chart, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { Subscription } from 'rxjs';
import { Device } from '../../services/device.service';
import { DashboardApiService } from '../../services/dashboard-api.service';
import { ThemeService } from '../../services/theme.service';
import { SegmentedComponent, type SegmentOption } from '../../ui';
import { deviceKind } from '../room-devices';

Chart.register(LineController, LineElement, PointElement, LinearScale, Filler, Tooltip);

const HOURS = 24;
const REFRESH_MS = 60_000;

interface Point { x: number; y: number; min: number; max: number }

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/**
 * Last 24 hours of one room sensor (temperature or humidity), one series on one axis.
 * With both kinds present a segmented control picks which. Min / average / max are
 * also printed, so the numbers never live only in the drawing.
 */
@Component({
  selector: 'app-room-history',
  standalone: true,
  imports: [SegmentedComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h3 class="title">Last 24 hours</h3>
      @if (options().length > 1) {
        <ui-segmented label="Reading" [options]="options()" [value]="chosenId()" (valueChange)="chosen.set($event)" />
      }
    </div>
    @if (stats(); as s) {
      <p class="stats">
        Low <span class="num">{{ fmt(s.min) }}</span>, average <span class="num">{{ fmt(s.avg) }}</span>, high <span class="num">{{ fmt(s.max) }}</span>
      </p>
    }
    <div class="canvas" [hidden]="!points().length">
      <canvas #canvas [attr.aria-label]="'Chart of ' + sensorLabel().toLowerCase() + ' over the last 24 hours'" role="img"></canvas>
    </div>
    @if (!points().length) {
      <p class="empty">{{ loading() ? 'Loading readings…' : 'No readings in the last 24 hours.' }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .title {
      font-size: var(--text-sm);
      font-weight: var(--weight-semibold);
    }
    .stats,
    .empty {
      margin: 0;
      color: var(--muted);
    }
    .num {
      color: var(--ink);
      font-variant-numeric: tabular-nums;
    }
    .canvas {
      position: relative;
      height: 180px;
    }
  `,
})
export class RoomHistoryComponent {
  /** The room's temperature and humidity sensors. */
  readonly sensors = input.required<Device[]>();
  /** Formats a temperature in the user's unit. */
  readonly formatTemp = input<(c: number) => string>(c => `${c.toFixed(1)} °C`);

  protected readonly chosen = signal<string | null>(null);
  protected readonly options = computed<SegmentOption[]>(() =>
    this.sensors().map(s => ({ value: s.id, label: deviceKind(s) === 'humidity' ? 'Humidity' : 'Temperature' })));
  private readonly sensor = computed(() => this.sensors().find(s => s.id === this.chosen()) ?? this.sensors()[0] ?? null);
  protected readonly chosenId = computed(() => this.sensor()?.id ?? '');
  protected readonly sensorLabel = computed(() => (this.sensor() && deviceKind(this.sensor()!) === 'humidity' ? 'Humidity' : 'Temperature'));

  protected readonly points = signal<Point[]>([]);
  protected readonly loading = signal(true);
  protected readonly stats = computed(() => {
    const ys = this.points().map(p => p.y);
    if (!ys.length) return null;
    return { min: Math.min(...this.points().map(p => p.min)), max: Math.max(...this.points().map(p => p.max)), avg: ys.reduce((a, b) => a + b, 0) / ys.length };
  });

  private readonly api = inject(DashboardApiService);
  private readonly theme = inject(ThemeService);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart<'line', Point[]> | null = null;
  private fetchSub?: Subscription;

  constructor() {
    // Fetch whenever the sensor changes, then once a minute.
    effect(onCleanup => {
      const s = this.sensor();
      untracked(() => {
        this.points.set([]);
        if (!s) return;
        this.loading.set(true);
        this.fetch(s.name);
      });
      const timer = s ? setInterval(() => this.fetch(s.name), REFRESH_MS) : undefined;
      onCleanup(() => {
        clearInterval(timer);
        this.fetchSub?.unsubscribe();
      });
    });

    // Draw on new data and on any theme change (colours come from the CSS tokens).
    effect(() => {
      const pts = this.points();
      const el = this.canvas()?.nativeElement;
      this.theme.state();
      this.theme.effectiveMode();
      untracked(() => this.draw(el, pts));
    });

    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }

  protected fmt(v: number): string {
    return this.sensorLabel() === 'Humidity' ? `${Math.round(v)} %` : this.formatTemp()(v);
  }

  private fetch(name: string): void {
    this.fetchSub?.unsubscribe();
    this.fetchSub = this.api.getReadingsByDevice(name, HOURS).subscribe({
      next: rs => {
        this.loading.set(false);
        this.points.set(rs.map(r => ({ x: new Date(r.timestamp).getTime(), y: r.value, min: r.min, max: r.max })).sort((a, b) => a.x - b.x));
      },
      error: () => {
        this.loading.set(false);
        this.points.set([]);
      },
    });
  }

  private draw(el: HTMLCanvasElement | undefined, pts: Point[]): void {
    if (!el || !pts.length) {
      this.chart?.destroy();
      this.chart = null;
      return;
    }
    const css = getComputedStyle(document.documentElement);
    const tok = (n: string) => css.getPropertyValue(n).trim();
    const line = tok('--focus');
    const ink = tok('--ink');
    const muted = tok('--muted');
    const grid = tok('--line');
    const surface = tok('--surface');
    const font = { family: tok('--font'), size: 12 };

    this.chart?.destroy();
    this.chart = new Chart(el, {
      type: 'line',
      data: {
        datasets: [{
          data: pts,
          borderColor: line,
          borderWidth: 2,
          backgroundColor: /^#[0-9a-f]{6}$/i.test(line) ? `${line}1a` : 'transparent', // tokens are hex: 10% wash
          fill: 'origin',
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: line,
          pointHoverBorderColor: surface,
          pointHoverBorderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: surface,
            borderColor: grid,
            borderWidth: 1,
            titleColor: muted,
            bodyColor: ink,
            titleFont: font,
            bodyFont: { ...font, size: 14 },
            displayColors: false,
            callbacks: {
              title: items => time(items[0].parsed.x ?? 0),
              label: item => this.fmt(item.parsed.y ?? 0),
            },
          },
        },
        scales: {
          x: {
            type: 'linear',
            min: pts[0].x,
            max: pts[pts.length - 1].x,
            grid: { display: false },
            border: { color: grid },
            ticks: { color: muted, font, maxTicksLimit: 5, maxRotation: 0, callback: v => time(Number(v)) },
          },
          y: {
            grace: '10%',
            grid: { color: grid },
            border: { display: false },
            ticks: { color: muted, font, maxTicksLimit: 4, callback: v => this.fmt(Number(v)) },
          },
        },
      },
    });
  }
}
