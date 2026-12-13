// Writes the web theme from design/tokens.json, the one platform-neutral token
// source. `--check` fails when the generated CSS or a copied startup color is
// stale, so the JSON stays the only place a token value changes.
import { readFileSync, writeFileSync } from 'node:fs';

const source = 'design/tokens.json';
const target = 'apps/web/src/ui/tokens.css';
const media = {
  touch: '(max-width: 767px), (any-pointer: coarse)',
  phone: '(max-width: 767px)',
};

const tokens = JSON.parse(readFileSync(source, 'utf8'));
const themed = (value) => typeof value === 'object' && value !== null && 'dark' in value;

function collect() {
  const dark = [];
  const light = [];
  const responsive = { touch: [], phone: [] };
  const add = (name, value) => {
    if (themed(value)) {
      dark.push([name, value.dark]);
      light.push([name, value.light]);
    } else dark.push([name, value]);
  };
  for (const [key, value] of Object.entries(tokens.color)) add(key, value);
  for (const [key, value] of Object.entries(tokens.swoosh)) add(`swoosh-${key}`, value);
  add('radius', tokens.radius);
  for (const [key, sizes] of Object.entries(tokens.text)) {
    add(`text-${key}`, sizes.base);
    for (const query of Object.keys(media)) {
      if (sizes[query]) responsive[query].push([`text-${key}`, sizes[query]]);
    }
  }
  for (const [key, value] of Object.entries(tokens.motion)) add(`motion-${key}`, value);
  for (const [key, value] of Object.entries(tokens.ease)) add(`ease-${key}`, value);
  return { dark, light, responsive };
}

function block(selector, entries, indent = '') {
  const lines = entries.map(([name, value]) => `${indent}  --${name}: ${value};`);
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

export function renderTokens() {
  const { dark, light, responsive } = collect();
  const parts = [
    `/* Generated from ${source} by scripts/build-design-tokens.mjs. Do not edit. */`,
    block(':root', [['color-scheme', 'dark'], ...dark]),
    block(":root[data-theme='light']", [['color-scheme', 'light'], ...light]),
    ...Object.entries(media).map(
      ([query, condition]) =>
        `@media ${condition} {\n${block(':root', responsive[query], '  ')}\n}`,
    ),
  ];
  // color-scheme is a property, not a custom property.
  return `${parts.join('\n\n').replaceAll('--color-scheme:', 'color-scheme:')}\n`;
}

// Startup code paints before any stylesheet loads, so it carries copies of the
// page background. These must match the tokens.
function startupCopies() {
  const background = tokens.color.background;
  return [
    ['apps/web/index.html', `<meta name="theme-color" content="${background.dark}" />`],
    [
      'apps/web/src/ui/appearance-bootstrap.ts',
      `dark ? '${background.dark}' : '${background.light}'`,
    ],
  ];
}

const errors = [];
const css = renderTokens();
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== css) {
    errors.push(`${target} is stale. Run: node scripts/build-design-tokens.mjs`);
  }
} else {
  writeFileSync(target, css);
}
for (const [path, expected] of startupCopies()) {
  if (!readFileSync(path, 'utf8').includes(expected)) {
    errors.push(`${path} must contain ${expected} to match ${source}.`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Design tokens: ${target} matches ${source}.`);
