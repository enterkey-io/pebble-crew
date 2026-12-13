// Reads the component library (design/components/*.md) and its live examples
// (design/examples/<id>.html). Every entry must describe the same parts, and
// every source file it names must exist, so the library cannot quietly rot.
import { existsSync, readFileSync, readdirSync } from 'node:fs';

export const componentDirectory = 'design/components';
export const exampleDirectory = 'design/examples';
export const requiredFields = [
  'Source',
  'Anatomy',
  'States',
  'Light and dark',
  'Phone and desktop',
  'Motion',
  'Do',
  "Don't",
];

export function readComponents() {
  const errors = [];
  const ids = new Set();
  const groups = readdirSync(componentDirectory)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((file) => {
      const path = `${componentDirectory}/${file}`;
      const text = readFileSync(path, 'utf8');
      const title = /^# (.+)$/m.exec(text)?.[1];
      if (!title) errors.push(`${path} needs a "# Group" title.`);
      const entries = text
        .split(/^## /m)
        .slice(1)
        .map((chunk) => {
          const heading = /^(.+?) \{#([a-z0-9-]+)\}\s*$/m.exec(chunk);
          if (!heading) {
            errors.push(`${path}: each entry needs "## Name {#id}".`);
            return undefined;
          }
          const [, name, id] = heading;
          if (ids.has(id)) errors.push(`${path}: duplicate id ${id}.`);
          ids.add(id);
          const fields = Object.fromEntries(
            [...chunk.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map((m) => [m[1], m[2]]),
          );
          for (const field of requiredFields) {
            if (!fields[field]) errors.push(`${path} ${id}: missing "${field}".`);
          }
          for (const [, source] of (fields.Source ?? '').matchAll(/`([^`]+)`/g)) {
            if (!existsSync(source)) errors.push(`${path} ${id}: source ${source} does not exist.`);
          }
          const examplePath = `${exampleDirectory}/${id}.html`;
          const example = existsSync(examplePath) ? readFileSync(examplePath, 'utf8') : undefined;
          return { id, name, fields, example };
        })
        .filter(Boolean);
      return { title, file, entries };
    });
  if (existsSync(exampleDirectory)) {
    for (const file of readdirSync(exampleDirectory)) {
      const id = file.replace(/\.html$/, '');
      if (!ids.has(id)) errors.push(`${exampleDirectory}/${file} has no component entry.`);
    }
  }
  return { groups, errors };
}

const esc = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

/** Inline Markdown used in the library: `code` and **bold**. */
export function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}
