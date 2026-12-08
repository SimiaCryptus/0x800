// Every tile fg/bg pair (and key UI text pairs) in every ThemeCAD theme must
// reach WCAG AA/AAA contrast.
import assert from 'node:assert/strict';
import { test } from './harness.js';
import { themes } from '../src/themes.js';

const TILE_KEYS = [
  '1',
  '2',
  '4',
  '8',
  '10',
  '20',
  '40',
  '80',
  '100',
  '200',
  '400',
  '800',
  '1000',
  '2000',
  '4000',
  '8000',
];

function oklchToLinearRgb(L, C, Hdeg) {
  const h = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  return [
    clamp(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function luminance(color) {
  const s = color.trim();
  if (s.startsWith('#')) {
    const n = parseInt(s.slice(1), 16);
    const chan = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return (
      0.2126 * chan((n >> 16) & 255) + 0.7152 * chan((n >> 8) & 255) + 0.0722 * chan(n & 255)
    );
  }
  const m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/i.exec(s);
  if (!m) throw new Error(`Unsupported color syntax: ${color}`);
  const L = m[2] === '%' ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
  const C = parseFloat(m[3]);
  const H = parseFloat(m[4]);
  const [r, g, b] = oklchToLinearRgb(L, C, H);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const la = luminance(a),
    lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test('every tile fg/bg pair has contrast ≥ 4.5:1 in every theme', () => {
  assert.ok(themes.length >= 6, `expected at least 6 themes, got ${themes.length}`);

  let checked = 0;
  for (const theme of themes) {
    const t = theme.tokens;
    for (const k of TILE_KEYS) {
      const bg = t[`--color-tile-${k}`];
      const fg = t[`--color-tile-${k}-fg`];
      assert.ok(bg, `${theme.id}: missing --color-tile-${k}`);
      assert.ok(fg, `${theme.id}: missing --color-tile-${k}-fg`);
      const ratio = contrast(bg, fg);
      assert.ok(
        ratio >= 4.5,
        `${theme.id}: --color-tile-${k} (${bg}) on ${fg} is ${ratio.toFixed(2)}:1`
      );
      checked++;
    }

    // Verify core UI text contrast floors
    const textRatio = contrast(t['--color-text'], t['--color-canvas']);
    assert.ok(
      textRatio >= 7,
      `${theme.id}: --color-text on --color-canvas is ${textRatio.toFixed(2)}:1`
    );
    const mutedRatio = contrast(t['--color-text-muted'], t['--color-canvas']);
    assert.ok(
      mutedRatio >= 4.5,
      `${theme.id}: --color-text-muted on --color-canvas is ${mutedRatio.toFixed(2)}:1`
    );
    const panelRatio = contrast(t['--color-panel-fg'], t['--color-panel']);
    assert.ok(
      panelRatio >= 7,
      `${theme.id}: --color-panel-fg on --color-panel is ${panelRatio.toFixed(2)}:1`
    );
    const onBrandRatio = contrast(t['--color-on-brand'], t['--color-brand']);
    assert.ok(
      onBrandRatio >= 4.5,
      `${theme.id}: --color-on-brand on --color-brand is ${onBrandRatio.toFixed(2)}:1`
    );
    const onAccentRatio = contrast(t['--color-on-accent'], t['--color-accent']);
    assert.ok(
      onAccentRatio >= 4.5,
      `${theme.id}: --color-on-accent on --color-accent is ${onAccentRatio.toFixed(2)}:1`
    );
  }
  assert.equal(checked, themes.length * TILE_KEYS.length);
});

const CANONICAL_CORE = [
  'mainMenu',
  'newGame',
  'hardcoreMode',
  'synthwave',
  'hydroZone',
  'jungleBiome',
  'questLog',
  'powerUp',
];

const CORE_TOKENS = [
  '--color-canvas',
  '--color-surface-1',
  '--color-surface-2',
  '--color-text',
  '--color-text-muted',
  '--color-border',
  '--color-brand',
  '--color-brand-hover',
  '--color-accent',
  '--color-on-accent',
  '--color-link',
  '--color-success',
  '--color-warning',
  '--color-danger',
];

test('all 8 Canonical Core themes and 14 Core UI Tokens are present', () => {
  const byId = new Map(themes.map((t) => [t.id, t]));
  for (const id of CANONICAL_CORE) {
    assert.ok(byId.has(id), `missing canonical core theme: ${id}`);
  }
  for (const theme of themes) {
    for (const tok of CORE_TOKENS) {
      assert.ok(theme.tokens[tok], `${theme.id}: missing core token ${tok}`);
    }
  }
});
