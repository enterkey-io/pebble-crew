// Reads design/tokens.json and flattens it into CSS custom properties. Shared by
// the web stylesheet and the design reference page so both show the same values.
import { readFileSync } from 'node:fs';

export const tokenSource = 'design/tokens.json';
export const media = {
  touch: '(max-width: 767px), (any-pointer: coarse)',
  phone: '(max-width: 767px)',
};

export function readTokens() {
  return JSON.parse(readFileSync(tokenSource, 'utf8'));
}

const themed = (value) => typeof value === 'object' && value !== null && 'dark' in value;

/** CSS custom properties per theme, plus responsive type overrides. */
export function flatten(tokens) {
  const dark = [];
  const light = [];
  const responsive = { touch: [], phone: [] };
  const add = (name, value) => {
    if (themed(value)) {
      dark.push([name, value.dark]);
      light.push([name, value.light]);
    } else {
      dark.push([name, value]);
      light.push([name, value]);
    }
  };
  for (const [key, value] of Object.entries(tokens.color)) add(key, value);
  for (const [key, value] of Object.entries(tokens.swoosh)) add(`swoosh-${key}`, value);
  add('radius', tokens.radius);
  for (const [key, value] of Object.entries(tokens.shadow)) add(`shadow-${key}`, value);
  for (const [key, sizes] of Object.entries(tokens.text)) {
    add(`text-${key}`, sizes.base);
    for (const query of Object.keys(media)) {
      if (sizes[query]) responsive[query].push([`text-${key}`, sizes[query]]);
    }
  }
  for (const [key, value] of Object.entries(tokens.motion)) add(`motion-${key}`, value);
  for (const [key, value] of Object.entries(tokens.ease)) add(`ease-${key}`, value);
  for (const [key, value] of Object.entries(tokens.gesture))
    if (key.endsWith('-ms')) add(`gesture-${key.slice(0, -3)}`, `${value}ms`);
    else add(`gesture-${key}`, String(value));
  return { dark, light, responsive };
}

export function declarations(entries, indent = '  ') {
  return entries.map(([name, value]) => `${indent}--${name}: ${value};`).join('\n');
}
