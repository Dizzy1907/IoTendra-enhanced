// Single source of truth for Graphite colour tokens (spec: docs/superpowers/specs/2026-11-30-frontend-redesign-design.md).
// src/styles.css copies these values by hand; contrast.test.ts checks every value there matches this file
// (see cssBlocks) and that all text pairs pass WCAG AA. Change a colour here first, then in styles.css.
// No runtime imports: `npm test` runs this file directly in Node.

export type Mode = 'light' | 'dark';
type AccentName = 'amber' | 'sage' | 'sky' | 'rose';

// `--control-line` outlines form controls (inputs, selects, segmented groups): >= 3:1 against bg, surface and
// surface-2 (WCAG 1.4.11) where the soft `--line` / `--wall` are not. Same for every accent; drawn at 1px.
export const base = {
  light: {
    '--bg': '#FAFAF9',
    '--surface': '#FFFFFF',
    '--surface-2': '#F4F4F2',
    '--ink': '#3A3B3E',
    '--muted': '#66686D',
    '--line': '#ECECEA',
    '--wall': '#D9DAD7',
    '--control-line': '#898A8E',
    '--lit': '#FDF5E2',
    '--lamp': '#E9B949',
  },
  dark: {
    '--bg': '#17181A',
    '--surface': '#1E1F22',
    '--surface-2': '#25272A',
    '--ink': '#C9CACD',
    '--muted': '#989A9F',
    '--line': '#2A2C30',
    '--wall': '#36383D',
    '--control-line': '#717378',
    '--lit': '#2C2720',
    '--lamp': '#D9AC45',
  },
} as const;

// `--focus` is the keyboard focus ring: >= 3:1 against bg, surface and surface-2 (WCAG 1.4.11).
// In light mode `--accent-strong` is too pale for that, so the ring uses a deeper shade of the accent.
type AccentTokens = { '--accent-fill': string; '--accent-ink': string; '--accent-strong': string; '--focus': string };

export const accents: Record<AccentName, Record<Mode, AccentTokens>> = {
  amber: {
    light: { '--accent-fill': '#FBEFD0', '--accent-ink': '#6B4F12', '--accent-strong': '#EBC15E', '--focus': '#A57F22' },
    dark: { '--accent-fill': '#3A3121', '--accent-ink': '#EAC66F', '--accent-strong': '#E2B653', '--focus': '#E2B653' },
  },
  sage: {
    light: { '--accent-fill': '#E3EEE6', '--accent-ink': '#2F5A40', '--accent-strong': '#7FB394', '--focus': '#5A9271' },
    dark: { '--accent-fill': '#1F2B24', '--accent-ink': '#9CCBAE', '--accent-strong': '#6FA886', '--focus': '#6FA886' },
  },
  sky: {
    light: { '--accent-fill': '#E2ECF7', '--accent-ink': '#2B5687', '--accent-strong': '#7BA7DA', '--focus': '#4F86BD' },
    dark: { '--accent-fill': '#1E2733', '--accent-ink': '#9DC0EA', '--accent-strong': '#6C98CC', '--focus': '#6C98CC' },
  },
  rose: {
    light: { '--accent-fill': '#F7E4E7', '--accent-ink': '#8A3A4A', '--accent-strong': '#D98C9B', '--focus': '#B9687A' },
    dark: { '--accent-fill': '#321F24', '--accent-ink': '#E7A9B5', '--accent-strong': '#C97D8C', '--focus': '#C97D8C' },
  },
};

// Status: `--ok` etc. are the spec colours (icons, borders, dots; same in both modes).
// `--*-tint` is the chip background and `--*-ink` the status word; inks are tuned per mode for AA.
type StatusTokens = Record<
  '--ok' | '--ok-tint' | '--ok-ink' | '--warning' | '--warning-tint' | '--warning-ink' | '--alert' | '--alert-tint' | '--alert-ink',
  string
>;

const normalColors = { '--ok': '#3F8F63', '--warning': '#C08A1E', '--alert': '#C2453A' };
const colorblindColors = { '--ok': '#0072B2', '--warning': '#E69F00', '--alert': '#D55E00' };

export const status: Record<'normal' | 'colorblind', Record<Mode, StatusTokens>> = {
  normal: {
    light: {
      ...normalColors,
      '--ok-tint': '#E7F2EB', '--ok-ink': '#2F6B4A',
      '--warning-tint': '#FBF1DC', '--warning-ink': '#7A5612',
      '--alert-tint': '#FAE6E3', '--alert-ink': '#9E352B',
    },
    dark: {
      ...normalColors,
      '--ok-tint': '#1C2A22', '--ok-ink': '#7FC39B',
      '--warning-tint': '#2E2716', '--warning-ink': '#E0B354',
      '--alert-tint': '#331D1B', '--alert-ink': '#EE8F85',
    },
  },
  colorblind: {
    light: {
      ...colorblindColors,
      '--ok-tint': '#E3EFF7', '--ok-ink': '#005A8C',
      '--warning-tint': '#FCEFD6', '--warning-ink': '#7A5400',
      '--alert-tint': '#FBE7DC', '--alert-ink': '#9A4300',
    },
    dark: {
      ...colorblindColors,
      '--ok-tint': '#172634', '--ok-ink': '#6FB3E0',
      '--warning-tint': '#2F2510', '--warning-ink': '#E6A93A',
      '--alert-tint': '#33201A', '--alert-ink': '#F0996A',
    },
  },
};

/** The CSS rule blocks styles.css must contain, selector -> custom properties. */
export function cssBlocks(): Record<string, Record<string, string>> {
  const blocks: Record<string, Record<string, string>> = {
    ':root': { ...base.light, ...accents.amber.light, ...status.normal.light },
    ':root[data-mode="dark"]': { ...base.dark, ...accents.amber.dark, ...status.normal.dark },
    ':root[data-cb="on"]': status.colorblind.light,
    ':root[data-mode="dark"][data-cb="on"]': status.colorblind.dark,
  };
  for (const name of ['sage', 'sky', 'rose'] as const) {
    blocks[`:root[data-accent="${name}"]`] = accents[name].light;
    blocks[`:root[data-mode="dark"][data-accent="${name}"]`] = accents[name].dark;
  }
  return blocks;
}
