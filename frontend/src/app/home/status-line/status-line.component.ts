import { ChangeDetectionStrategy, Component, DestroyRef, NgZone, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent, IconComponent, ToastService } from '../../ui';

// Ankara, as before.
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=39.9334&longitude=32.8597&current=temperature_2m,weather_code&timezone=auto';

// Emoji for the line, the word for screen readers.
function weatherWord(code: number): [string, string] {
  if (code === 0) return ['☀️', 'clear'];
  if (code <= 3) return ['⛅', 'partly cloudy'];
  if (code <= 48) return ['🌫️', 'foggy'];
  if (code <= 67) return ['🌧️', 'rain'];
  if (code <= 77) return ['❄️', 'snow'];
  if (code <= 82) return ['🌦️', 'showers'];
  return ['⛈️', 'thunderstorms'];
}

// Spoken words (Turkish, as the recogniser listens in tr-TR, plus English) -> room name.
const ROOM_WORDS: [string[], string][] = [
  [['mutfak', 'kitchen'], 'Kitchen'],
  [['garaj', 'otopark', 'garage'], 'Garage'],
  [['koridor', 'corridor'], 'Corridor'],
  [['banyo', 'bathroom'], 'Bathroom'],
  [['çocuk', 'kids'], 'Kids Room'],
  [['yatak', 'bedroom'], 'Parent Bedroom'],
  [['salon', 'hol', 'hall'], 'Hall'],
];
const PAGE_WORDS: [string[], string][] = [
  [['senaryo', 'scene'], 'scenes'],
  [['profil', 'profile'], 'profile'],
  [['ayar', 'settings'], 'settings'],
];

/**
 * The line above the plan: what the house is doing in one sentence, inside temperature,
 * current weather and the voice control button.
 */
@Component({
  selector: 'app-status-line',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="sentence">{{ sentence() }}</h1>
    <div class="facts">
      @if (inside()) {
        <span class="fact"><ui-icon name="thermometer" [size]="16" /><span>Inside <span class="num">{{ inside() }}</span></span></span>
      }
      @if (weather(); as w) {
        <span class="fact"><span>Ankara <span class="num">{{ outside(w.temp) }}</span> <span role="img" [attr.aria-label]="w.word[1]" [attr.title]="w.word[1]">{{ w.word[0] }}</span></span></span>
      }
      <button
        ui-button
        variant="ghost"
        type="button"
        class="mic"
        [class.is-on]="listening()"
        [attr.aria-pressed]="listening()"
        (click)="toggleVoice()"
      >
        <ui-icon name="mic" [size]="18" />
        {{ listening() ? 'Listening…' : 'Voice' }}
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 8px 24px;
    }
    .sentence {
      max-width: 64ch;
      font-size: var(--text-xl);
      font-weight: var(--weight-regular);
      line-height: 1.2;
      letter-spacing: -0.01em;
    }
    .sentence::first-letter {
      text-transform: uppercase;
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 20px;
      color: var(--muted);
    }
    .fact {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .num {
      color: var(--ink);
      font-variant-numeric: tabular-nums;
    }
    .mic {
      margin-left: -8px;
    }
    .mic.is-on {
      background: var(--accent-fill);
      color: var(--accent-ink);
    }
    @media (max-width: 899.98px) {
      .sentence {
        font-size: var(--text-lg);
      }
    }
  `,
})
export class StatusLineComponent {
  readonly sentence = input.required<string>();
  /** Formatted inside temperature, e.g. "21.5 °C"; empty hides it. */
  readonly inside = input('');
  readonly fahrenheit = input(false);
  /** A spoken room name was recognised. */
  readonly voiceRoom = output<string>();

  protected readonly weather = signal<{ temp: number; word: [string, string] } | null>(null);
  protected readonly listening = signal(false);

  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);
  private recognition: { stop(): void } | null = null;

  constructor() {
    const sub = inject(HttpClient).get<{ current: { temperature_2m: number; weather_code: number } }>(WEATHER_URL).subscribe({
      next: d => this.weather.set({ temp: d.current.temperature_2m, word: weatherWord(d.current.weather_code) }),
      // Weather is a nice-to-have: without it the line simply leaves it out.
      error: () => {},
    });
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      this.recognition?.stop();
    });
  }

  protected outside(c: number): string {
    return this.fahrenheit() ? `${Math.round(c * 9 / 5 + 32)} °F` : `${Math.round(c)} °C`;
  }

  protected toggleVoice(): void {
    if (this.listening()) {
      this.recognition?.stop();
      this.listening.set(false);
      return;
    }
    const w = window as unknown as Record<string, unknown>;
    const Recognition = (w['SpeechRecognition'] || w['webkitSpeechRecognition']) as (new () => SpeechLike) | undefined;
    if (!Recognition) {
      this.toast.show('Voice control needs Chrome or Edge.', 'error');
      return;
    }
    const rec = new Recognition();
    rec.lang = 'tr-TR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = e => this.zone.run(() => this.handle(e.results[0][0].transcript.toLowerCase().trim()));
    rec.onerror = e => this.zone.run(() => {
      this.listening.set(false);
      if (e.error === 'not-allowed') this.toast.show('Allow microphone access in the browser to use voice control.', 'error');
    });
    rec.onend = () => this.zone.run(() => this.listening.set(false));
    this.recognition = rec;
    this.listening.set(true);
    try {
      rec.start();
    } catch {
      this.listening.set(false);
    }
  }

  private handle(said: string): void {
    for (const [words, room] of ROOM_WORDS) {
      if (words.some(word => said.includes(word))) {
        this.voiceRoom.emit(room);
        return;
      }
    }
    for (const [words, page] of PAGE_WORDS) {
      if (words.some(word => said.includes(word))) {
        this.router.navigate(['..', page], { relativeTo: this.route });
        return;
      }
    }
    this.toast.show(`Heard “${said}”. Say a room, like kitchen, or a page, like scenes.`);
  }
}

interface SpeechLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
}
