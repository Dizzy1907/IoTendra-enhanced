import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Path data on a 24 x 24 grid. Each entry is a list of shapes drawn as outlines. */
type Shape = { d: string } | { cx: number; cy: number; r: number } | { x: number; y: number; w: number; h: number; rx: number };

const ICONS = {
  home: [{ d: 'M3.5 10.5 12 3.8l8.5 6.7' }, { d: 'M5.5 9v11h13V9' }, { d: 'M10 20v-5.5h4V20' }],
  scenes: [{ d: 'M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20' }, { cx: 15, cy: 7, r: 2.5 }, { cx: 9, cy: 17, r: 2.5 }],
  rules: [{ cx: 6, cy: 5, r: 2 }, { d: 'M6 7v3a4 4 0 0 0 4 4h9' }, { d: 'M16 11l3 3-3 3' }],
  activity: [{ d: 'M3 12h4l2.5-6.5 5 13 2.5-6.5h4' }],
  settings: [
    {
      d: 'M18.85 9.79 21.27 9.93v4.14l-2.42.14-.44 1.07 1.61 1.81-2.93 2.93-1.81-1.61-1.07.44-.14 2.42H9.93l-.14-2.42-1.07-.44-1.81 1.61-2.93-2.93 1.61-1.81-.44-1.07-2.42-.14V9.93l2.42-.14.44-1.07-1.61-1.81 2.93-2.93 1.81 1.61 1.07-.44.14-2.42h4.14l.14 2.42 1.07.44 1.81-1.61 2.93 2.93-1.61 1.81z',
    },
    { cx: 12, cy: 12, r: 3 },
  ],
  bell: [{ d: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z' }, { d: 'M10 20.5a2 2 0 0 0 4 0' }],
  user: [{ cx: 12, cy: 8, r: 3.5 }, { d: 'M5 20a7 7 0 0 1 14 0' }],
  mic: [{ x: 9, y: 3, w: 6, h: 11, rx: 3 }, { d: 'M6 11a6 6 0 0 0 12 0M12 17v4' }],
  lamp: [
    { d: 'M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1v.6h5v-.6c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3z' },
    { d: 'M9.5 19h5M10.5 21.5h3' },
  ],
  window: [{ x: 5, y: 3, w: 14, h: 15, rx: 1 }, { d: 'M12 3v15M5 10.5h14' }, { d: 'M3.5 21h17' }],
  curtain: [{ d: 'M3 4h18' }, { d: 'M5 4c0 5.5 1 9 3.5 11.5C7.5 17.5 7 19 7 20.5H4.5' }, { d: 'M19 4c0 5.5-1 9-3.5 11.5 1 2 1.500 3.500 1.500 5H19.500' }, { d: 'M12 4v16' }],
  door: [{ d: 'M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16' }, { x: 9, y: 6, w: 6, h: 5, rx: 0.5 }, { x: 9, y: 13, w: 6, h: 5, rx: 0.5 }, { d: 'M16.500 12h.01' }],
  lock: [{ x: 5, y: 11, w: 14, h: 10, rx: 2 }, { d: 'M8 11V8a4 4 0 0 1 8 0v3' }, { d: 'M12 15v2' }],
  unlock: [{ x: 5, y: 11, w: 14, h: 10, rx: 2 }, { d: 'M8 11V8a4 4 0 0 1 7.6-1.7' }, { d: 'M12 15v2' }],
  thermometer: [{ d: 'M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z' }, { d: 'M12 10v7' }],
  droplet: [{ d: 'M12 3.5c3 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.5 6-10.5z' }],
  motion: [{ cx: 12, cy: 12, r: 1.5 }, { d: 'M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8' }],
  smoke: [{ d: 'M7 20c-2.5-2.5 2.5-4.5 0-7s2.5-4.5 0-7M12.5 21c-2.5-2.5 2.5-4.5 0-7s2.5-4.5 0-7s1.5-2 0-3M18 20c-2.5-2.5 2.5-4.5 0-7s2.5-4.5 0-7' }],
  leak: [
    { d: 'M12 3c2 2.8 4 5 4 7.3a4 4 0 0 1-8 0C8 8 10 5.8 12 3z' },
    { d: 'M3 19c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1' },
  ],
  cloud: [{ d: 'M7.5 18.5h9a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 6.5 9.5a4.5 4.5 0 0 0 1 9z' }],
  sun: [{ cx: 12, cy: 12, r: 4 }, { d: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4' }],
  moon: [{ d: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z' }],
  help: [{ cx: 12, cy: 12, r: 8.5 }, { d: 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 16.5h.01' }],
  logout: [{ d: 'M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4' }, { d: 'M10 12h10M16.5 8.5 20 12l-3.5 3.5' }],
  plus: [{ d: 'M12 5v14M5 12h14' }],
  edit: [{ d: 'M4 20h4L19 9l-4-4L4 16z' }, { d: 'M13.5 6.5l4 4' }],
  trash: [{ d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' }, { d: 'M10 11v6M14 11v6' }],
  close: [{ d: 'M6 6l12 12M18 6 6 18' }],
  check: [{ d: 'M5 12.5l4.5 4.5L19 7' }],
  warning: [{ d: 'M12 4 2.8 19.5h18.4z' }, { d: 'M12 10v4M12 17h.01' }],
  chevron: [{ d: 'M9 6l6 6-6 6' }],
  calendar: [{ d: 'M5 5.5h14V20H5zM5 10h14M9 3v4M15 3v4' }],
  search: [{ d: 'M3 11a8 8 0 1 0 16 0 8 8 0 1 0-16 0' }, { d: 'M21 21l-5-5' }],
  clock: [{ d: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0' }, { d: 'M12 7v5l3 2' }],
  // Status shapes (not in the brief's list): info circle and alert octagon, so every status has its own shape.
  info: [{ cx: 12, cy: 12, r: 8.5 }, { d: 'M12 11v5M12 8h.01' }],
  alert: [{ d: 'M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3z' }, { d: 'M12 8v5M12 16h.01' }],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

/**
 * Inline SVG icon, 1.5 px stroke at any size, drawn in currentColor.
 * Decorative by default (aria-hidden); pass `label` when the icon alone carries meaning.
 */
@Component({
  selector: 'ui-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.aria-hidden]': 'label() ? null : "true"',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label() || null',
    '[style.--icon-size.px]': 'size()',
  },
  template: `
    <svg viewBox="0 0 24 24" focusable="false">
      @for (s of shapes(); track $index) {
        @if (s.tag === 'path') {
          <path [attr.d]="s.d" />
        } @else if (s.tag === 'circle') {
          <circle [attr.cx]="s.cx" [attr.cy]="s.cy" [attr.r]="s.r" />
        } @else {
          <rect [attr.x]="s.x" [attr.y]="s.y" [attr.width]="s.w" [attr.height]="s.h" [attr.rx]="s.rx" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: var(--icon-size, 20px);
      height: var(--icon-size, 20px);
      color: inherit;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.5px;
      stroke-linecap: round;
      stroke-linejoin: round;
      overflow: visible;
    }
    path, circle, rect {
      vector-effect: non-scaling-stroke;
    }
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly label = input<string>('');

  protected readonly shapes = computed(() =>
    (ICONS[this.name()] as Shape[] | undefined ?? []).map(s => {
      const a = s as Partial<{ d: string; cx: number; cy: number; r: number; x: number; y: number; w: number; h: number; rx: number }>;
      return { tag: 'd' in s ? 'path' : 'cx' in s ? 'circle' : 'rect', ...a };
    }),
  );
}
