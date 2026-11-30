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
