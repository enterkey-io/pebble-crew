// Writes every design-system output from design/tokens.json, the one
// platform-neutral token source: the web theme (apps/web/src/ui/tokens.css) and
// the design reference page (docs/design/index.html). `--check` fails when an
// output or a copied startup color is stale, so the JSON stays the only place a
// token value changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { declarations, flatten, media, readTokens, tokenSource } from './design-system/tokens.mjs';
import { renderReference } from './design-system/reference.mjs';

const tokens = readTokens();
const iconSource = 'apps/web/public/icons/pebble.svg';

function renderCss() {
  const { dark, light, responsive } = flatten(tokens);
  // Light only restates values that differ from dark.
  const darkValues = new Map(dark);
  const lightOnly = light.filter(([name, value]) => darkValues.get(name) !== value);
  const block = (selector, scheme, entries, indent = '') =>
    `${indent}${selector} {\n${scheme ? `${indent}  color-scheme: ${scheme};\n` : ''}${declarations(entries, `${indent}  `)}\n${indent}}`;
  const parts = [
    `/* Generated from ${tokenSource} by scripts/build-design-tokens.mjs. Do not edit. */`,
    block(':root', 'dark', dark),
    block(":root[data-theme='light']", 'light', lightOnly),
    // The installed iPhone app always launches dark (DESIGN.md, Loading screen): until
    // ui/launch-frame.ts hands over, a light choice keeps the dark values.
    block(
      ':root[data-theme][data-launch]',
      'dark',
      lightOnly.map(([name]) => [name, darkValues.get(name)]),
    ),
    ...Object.entries(media).map(
      ([query, condition]) =>
        `@media ${condition} {\n${block(':root', '', responsive[query], '  ')}\n}`,
    ),
  ];
  return `${parts.join('\n\n')}\n`;
}

const outputs = [
  ['apps/web/src/ui/tokens.css', renderCss()],
  ['docs/design/index.html', renderReference(tokens, readFileSync(iconSource, 'utf8'))],
];

// Startup code paints before any stylesheet loads, so it carries copies of the
// page background. These must match the tokens.
const background = tokens.color.background;
const startupCopies = [
  ['apps/web/index.html', `<meta name="theme-color" content="${background.dark}" />`],
  [
    'apps/web/src/ui/appearance-bootstrap.ts',
    `dark ? '${background.dark}' : '${background.light}'`,
  ],
];

const check = process.argv.includes('--check');
const errors = [];
for (const [path, content] of outputs) {
  if (!check) writeFileSync(path, content);
  else if (readFileSync(path, 'utf8') !== content) {
    errors.push(`${path} is stale. Run: npm run tokens`);
  }
}
for (const [path, expected] of startupCopies) {
  if (!readFileSync(path, 'utf8').includes(expected)) {
    errors.push(`${path} must contain ${expected} to match ${tokenSource}.`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Design tokens: ${outputs.map(([path]) => path).join(' and ')} match ${tokenSource}.`);
