import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrastRatio, luminance } from './contrast.ts';
import { base, accents, status, cssBlocks, type Mode } from './tokens.ts';

const AA = 4.5;
const modes: Mode[] = ['light', 'dark'];

function check(fg: string, bg: string, label: string) {
  const r = contrastRatio(fg, bg);
  assert.ok(r >= AA, `${label}: ${fg} on ${bg} = ${r.toFixed(2)} (< ${AA})`);
}

test('black on white is 21', () => {
  assert.ok(Math.abs(contrastRatio('#000000', '#FFFFFF') - 21) < 0.01);
  assert.ok(Math.abs(contrastRatio('#FFFFFF', '#000000') - 21) < 0.01);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
});

test('ink and muted pass AA on every background', () => {
  for (const m of modes) {
    const t = base[m];
    for (const fg of ['--ink', '--muted'] as const)
      for (const bg of ['--bg', '--surface', '--surface-2'] as const)
        check(t[fg], t[bg], `${m} ${fg} on ${bg}`);
  }
});

test('accent ink passes AA on accent fill (8 combos)', () => {
  for (const [name, a] of Object.entries(accents))
    for (const m of modes) check(a[m]['--accent-ink'], a[m]['--accent-fill'], `${m} ${name}`);
});

test('accent ink passes AA on bg and surface (8 combos)', () => {
  for (const [name, a] of Object.entries(accents))
    for (const m of modes)
      for (const bg of ['--bg', '--surface'] as const) check(a[m]['--accent-ink'], base[m][bg], `${m} ${name} accent-ink on ${bg}`);
});

test('ink and muted pass AA on lit rooms and on every accent fill', () => {
  for (const m of modes)
    for (const fg of ['--ink', '--muted'] as const) {
      check(base[m][fg], base[m]['--lit'], `${m} ${fg} on --lit`);
      for (const [name, a] of Object.entries(accents)) check(base[m][fg], a[m]['--accent-fill'], `${m} ${fg} on ${name} fill`);
    }
});

test('focus ring has 3:1 against bg, surface and surface-2 (8 combos, any colorblind setting)', () => {
  // data-cb only changes the ring width (--focus-w), not its colour or the backgrounds.
  for (const [name, a] of Object.entries(accents))
    for (const m of modes)
      for (const bg of ['--bg', '--surface', '--surface-2'] as const) {
        const r = contrastRatio(a[m]['--focus'], base[m][bg]);
        assert.ok(r >= 3, `${m} ${name} focus on ${bg} = ${r.toFixed(2)} (< 3)`);
      }
});

test('control line has 3:1 against bg, surface and surface-2 (both modes)', () => {
  // Form control outlines (WCAG 1.4.11). Not accent-dependent.
  for (const m of modes)
    for (const bg of ['--bg', '--surface', '--surface-2'] as const) {
      const r = contrastRatio(base[m]['--control-line'], base[m][bg]);
      assert.ok(r >= 3, `${m} control-line on ${bg} = ${r.toFixed(2)} (< 3)`);
    }
});

test('status ink passes AA on its tint and on surfaces (normal and colorblind)', () => {
  for (const [palette, s] of Object.entries(status))
    for (const m of modes)
      for (const k of ['ok', 'warning', 'alert'] as const) {
        const ink = s[m][`--${k}-ink`];
        check(ink, s[m][`--${k}-tint`], `${palette} ${m} ${k} on tint`);
        for (const bg of ['--bg', '--surface', '--surface-2'] as const)
          check(ink, base[m][bg], `${palette} ${m} ${k} on ${bg}`);
      }
});

test('light has nothing darker than ink; dark nothing lighter than ink', () => {
  for (const m of modes) {
    const limit = luminance(base[m]['--ink']);
    const all = [
      ...Object.values(base[m]),
      ...Object.values(accents).flatMap(a => Object.values(a[m])),
      ...Object.values(status).flatMap(s => Object.values(s[m])),
    ];
    for (const c of all) {
      const l = luminance(c);
      if (m === 'light') assert.ok(l >= limit - 1e-9, `light ${c} darker than ink`);
      else assert.ok(l <= limit + 1e-9, `dark ${c} lighter than ink`);
    }
  }
});

test('styles.css matches tokens.ts', () => {
  const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
  assert.match(css, /:focus-visible \{\s*outline: var\(--focus-w\) solid var\(--focus\);/, 'focus ring uses --focus and --focus-w');
  for (const [selector, vars] of Object.entries(cssBlocks())) {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `missing block ${selector}`);
    const body = css.slice(start, css.indexOf('}', start));
    for (const [name, value] of Object.entries(vars)) {
      const m = body.match(new RegExp(`(?:^|[\\s;{])${name}:\\s*([^;]+);`));
      assert.ok(m, `${selector} missing ${name}`);
      assert.equal(m[1].trim().toUpperCase(), value.toUpperCase(), `${selector} ${name}`);
    }
  }
});
