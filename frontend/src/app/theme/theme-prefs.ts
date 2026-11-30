// Pure theme preference helpers. No runtime imports: `npm test` runs this file directly in Node.

export type ThemeMode = 'light' | 'dark' | 'system';
export type Accent = 'amber' | 'sage' | 'sky' | 'rose';

export interface ThemeState {
  mode: ThemeMode;
  accent: Accent;
  colorblind: boolean;
}

export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];
export const ACCENTS: readonly Accent[] = ['amber', 'sage', 'sky', 'rose'];
export const DEFAULT_THEME: ThemeState = { mode: 'system', accent: 'amber', colorblind: false };

function parseObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Reads `themeMode`, `accent`, `colorblind` from a preferences JSON string; legacy `darkMode` is a fallback for mode. */
export function parseThemePrefs(raw: string | null | undefined): ThemeState {
  const p = parseObject(raw);
  const themeMode = p['themeMode'];
  const accent = p['accent'];
  let mode: ThemeMode = DEFAULT_THEME.mode;
  if (THEME_MODES.includes(themeMode as ThemeMode)) mode = themeMode as ThemeMode;
  else if (typeof p['darkMode'] === 'boolean') mode = p['darkMode'] ? 'dark' : 'light';
  return {
    mode,
    accent: ACCENTS.includes(accent as Accent) ? (accent as Accent) : DEFAULT_THEME.accent,
    colorblind: p['colorblind'] === true,
  };
}

/** Returns the full preferences JSON with only the theme keys replaced and legacy `darkMode` removed. */
export function mergeThemePrefs(raw: string | null | undefined, state: ThemeState): string {
  const { darkMode: _legacy, ...rest } = parseObject(raw);
  return JSON.stringify({ ...rest, themeMode: state.mode, accent: state.accent, colorblind: state.colorblind });
}

const THEME_KEYS = ['themeMode', 'accent', 'colorblind', 'darkMode'];

/** True when a preferences JSON string holds any theme key (current or legacy). */
export function hasThemePrefs(raw: string | null | undefined): boolean {
  const p = parseObject(raw);
  return THEME_KEYS.some(k => k in p);
}

/** Runs jobs one at a time, in call order; a failed job does not stop the ones after it. */
export type Serializer = <T>(job: () => Promise<T>) => Promise<T>;

export function createSerializer(): Serializer {
  let tail: Promise<unknown> = Promise.resolve();
  return job => {
    const run = tail.then(job, job);
    tail = run.catch(() => undefined);
    return run;
  };
}

/** The two profile endpoints: GET returns the raw preferences JSON, PUT replaces the whole blob. */
export interface PrefsApi {
  get(): Promise<string>;
  put(body: unknown): Promise<unknown>;
}

/**
 * Backend sync decisions for ThemeService, kept free of Angular so they can be tested in Node.
 * - save(): read-merge-write (GET, merge only the theme keys into the fresh blob, PUT the full object).
 *   Saves run one at a time; each merges the state as it is when its GET returns.
 * - loadForLogin(): the user's saved theme, or null when there is none, the request failed, or it is stale
 *   (the theme was changed locally, or a newer login load started, while it was in flight).
 * Failures never touch local state; they only warn.
 */
export class ThemeSync {
  private readonly api: PrefsApi;
  private readonly latest: () => ThemeState;
  private readonly warn: (message: string, error?: unknown) => void;
  private generation = 0;
  private readonly serialize: Serializer;
  private readonly onSaved?: (merged: string) => void;

  /** `serialize` lets other writers of the same blob share one queue; `onSaved` gets the blob that was just written. */
  constructor(
    api: PrefsApi,
    latest: () => ThemeState,
    warn: (message: string, error?: unknown) => void = console.warn,
    opts: { serialize?: Serializer; onSaved?: (merged: string) => void } = {},
  ) {
    this.api = api;
    this.latest = latest;
    this.warn = warn;
    this.serialize = opts.serialize ?? createSerializer();
    this.onSaved = opts.onSaved;
  }

  /** Call on every local theme change so an in-flight login load does not overwrite it. */
  noteLocalChange(): void {
    this.generation++;
  }

  save(): Promise<boolean> {
    return this.serialize(() => this.saveNow());
  }

  private async saveNow(): Promise<boolean> {
    let raw: string;
    try {
      raw = await this.api.get();
    } catch (error) {
      this.warn('Theme not saved: could not read profile preferences', error);
      return false;
    }
    try {
      const merged = mergeThemePrefs(raw, this.latest());
      await this.api.put(JSON.parse(merged));
      this.onSaved?.(merged);
      return true;
    } catch (error) {
      this.warn('Theme not saved: could not write profile preferences', error);
      return false;
    }
  }

  async loadForLogin(): Promise<ThemeState | null> {
    const started = ++this.generation;
    let raw: string;
    try {
      raw = await this.api.get();
    } catch (error) {
      this.warn('Could not load saved theme', error);
      return null;
    }
    if (started !== this.generation || !hasThemePrefs(raw)) return null;
    return parseThemePrefs(raw);
  }
}
