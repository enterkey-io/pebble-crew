// Renders docs/design/index.html, the visual reference for DESIGN.md. Every
// color, size, curve and timing on the page comes from design/tokens.json, so
// the page cannot drift from the app. Screens are the approved mockups.
import { readFileSync } from 'node:fs';
import { declarations, flatten } from './tokens.mjs';
import { inline, readComponents } from './components.mjs';

const css = readFileSync(new URL('./reference.css', import.meta.url), 'utf8');

// The wordmark uses the same hand-picked Caprasimo file the app ships, embedded
// so the standalone page never falls back to another serif.
const brandFont = readFileSync(
  new URL('../../apps/web/src/assets/fonts/Caprasimo-Regular.ttf', import.meta.url),
).toString('base64');
const brandFontFace = `@font-face { font-family: Caprasimo; src: url(data:font/ttf;base64,${brandFont}) format('truetype'); font-display: block; }`;

const designUrl = 'https://github.com/enterkey-io/pebble-crew/blob/main/DESIGN.md';

const esc = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

const colorGroups = [
  [
    'Surfaces',
    [
      'background',
      'rail',
      'card',
      'popover',
      'secondary',
      'muted',
      'accent',
      'composer',
      'surface-hover',
      'surface-selected',
      'surface-raised',
    ],
  ],
  [
    'Text and lines',
    [
      'foreground',
      'muted-foreground',
      'secondary-foreground',
      'card-foreground',
      'popover-foreground',
      'accent-foreground',
      'primary',
      'primary-foreground',
      'border',
      'input',
      'ring',
      'composer-border',
    ],
  ],
  ['Chat', ['bubble-owner', 'bubble-owner-foreground', 'bubble-pebble']],
  ['Glass', ['glass', 'glass-border']],
  ['Status', ['unread', 'attention', 'success', 'destructive', 'destructive-solid']],
  [
    'Charts and scrollbars',
    [
      'chart-1',
      'chart-2',
      'chart-3',
      'chart-4',
      'chart-5',
      'scrollbar-thumb',
      'scrollbar-thumb-hover',
    ],
  ],
];

const screens = {
  Phone: ['home', 'chat', 'long-press', 'approvals', 'search', 'settings', 'pebble-details'],
  Desktop: ['sidebar-chat', 'details-panel', 'narrow'],
};

function swoosh(tokens, placement, id) {
  const shape = tokens['swoosh-shape'][placement];
  const paths = shape.paths
    .map((d, i) => {
      const secondary = i > 0 ? shape.secondary : undefined;
      return `<path d="${d}" stroke="url(#${id})" stroke-width="${secondary?.stroke ?? shape.stroke}"${secondary ? ` opacity="${secondary.opacity}"` : ''}/>`;
    })
    .join('');
  return `<svg class="swoosh ${placement}" viewBox="${shape.viewBox}" preserveAspectRatio="${shape.anchor ?? 'xMinYMin'} slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--swoosh-ink)" stop-opacity="0"/><stop offset=".35" stop-color="var(--swoosh-core)"/><stop offset=".6" stop-color="var(--swoosh-glow)"/><stop offset="1" stop-color="var(--swoosh-ink)" stop-opacity="0"/></linearGradient></defs>${paths}</svg>`;
}

function themes(render) {
  return `<div class="pair">${['dark', 'light']
    .map(
      (theme) =>
        `<div class="theme ${theme}"><p class="label">${theme === 'dark' ? 'Dark' : 'Light'}</p>${render(theme)}</div>`,
    )
    .join('')}</div>`;
}

function section(id, title, intro, body) {
  return `<section id="${id}"><h2>${title}</h2><p class="intro">${intro}</p>${body}</section>`;
}

const table = (head, rows) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;

export function renderReference(tokens, iconSvg) {
  const { dark, light } = flatten(tokens);
  const named = Object.keys(tokens.color);
  const grouped = new Set(colorGroups.flatMap(([, names]) => names));
  const groups = [...colorGroups, ['Other', named.filter((n) => !grouped.has(n))]].filter(
    ([, names]) => names.length,
  );
  const value = (entries, name) => new Map(entries).get(name);

  const colors = groups
    .map(
      ([title, names]) =>
        `<h3>${title}</h3>${themes(
          (theme) =>
            `<div class="swatches">${names
              .map(
                (n) =>
                  `<div class="swatch"><span style="background:var(--${n})"></span><code>${n}</code><small>${esc(value(theme === 'dark' ? dark : light, n))}</small></div>`,
              )
              .join('')}</div>`,
        )}`,
    )
    .join('');

  const swooshSection = themes(
    (theme) =>
      `<div class="stage"><div class="stage-rail">${swoosh(tokens, 'rail', `r-${theme}`)}</div><div class="stage-chat">${swoosh(tokens, 'backdrop', `b-${theme}`)}</div></div>`,
  );

  const typeRows = Object.entries(tokens.text).map(([name, sizes]) => [
    `<code>text-${name}</code>`,
    sizes.base,
    sizes.phone ?? sizes.touch ?? '·',
    `<span style="font-size:var(--text-${name})">Pebble Crew keeps it calm.</span>`,
  ]);

  const springRows = Object.entries(tokens.spring).map(([name, s]) => [
    `<code>spring.${name}</code>`,
    `stiffness ${s.stiffness}, damping ${s.damping}`,
    `<button class="spring-demo" data-stiffness="${s.stiffness}" data-damping="${s.damping}" type="button"><span></span></button>`,
  ]);
  const durationRows = Object.entries(tokens.motion).map(([name, v]) => [
    `<code>motion-${name}</code>`,
    v,
    name === 'stagger'
      ? 'Delay between list rows on load (first 10 rows)'
      : `<span class="fade-demo" style="transition-duration:${v}">Hover me</span>`,
  ]);
  const gestureRows = Object.entries(tokens.gesture).map(([name, v]) => [
    `<code>${name}</code>`,
    String(v),
  ]);

  const library = readComponents();
  if (library.errors.length) throw new Error(library.errors.join('\n'));
  const fieldOrder = [
    'Anatomy',
    'States',
    'Light and dark',
    'Phone and desktop',
    'Motion',
    'Do',
    "Don't",
    'Source',
  ];
  const entry = (item) =>
    `<article class="entry" id="${item.id}"><h3>${inline(item.name)}</h3>${
      item.example
        ? themes(
            (theme) =>
              `<div class="example">${item.example.replace(/\{\{swoosh:(rail|backdrop)\}\}/g, (_, placement) => swoosh(tokens, placement, `${item.id}-${placement}-${theme}`))}</div>`,
          )
        : ''
    }<dl>${fieldOrder
      .map(
        (f) =>
          `<dt>${f}</dt><dd${f === 'Source' ? ' class="source"' : ''}>${inline(item.fields[f])}</dd>`,
      )
      .join('')}</dl></article>`;
  const groupId = (file) => file.replace(/^\d+-/, '').replace(/\.md$/, '');
  const librarySections = library.groups.map((group) =>
    section(
      groupId(group.file),
      group.title,
      `${group.entries.length} components: ${group.entries.map((e) => `<a href="#${e.id}">${inline(e.name)}</a>`).join(' · ')}`,
      group.entries.map(entry).join(''),
    ),
  );

  const screenBlocks = Object.entries(screens)
    .map(
      ([kind, names]) =>
        `<h3>${kind}</h3>${themes(
          (theme) =>
            `<div class="shots ${kind.toLowerCase()}">${names
              .map((n) => {
                const file = `screens/${kind === 'Desktop' ? 'desktop-' : ''}${theme}-${n}.jpg`;
                return `<figure><img loading="lazy" src="${file}" alt="${kind} ${n.replace(/-/g, ' ')}, ${theme}"><figcaption>${n.replace(/-/g, ' ')}</figcaption></figure>`;
              })
              .join('')}</div>`,
        )}`,
    )
    .join('');

  const body = [
    section(
      'principles',
      'Principles',
      `Rules live in <a href="${designUrl}">DESIGN.md</a>. This page shows them.`,
      `<ol class="principles"><li><b>Black and quiet.</b> Near-black or cool white surfaces; content leads.</li><li><b>One hue.</b> The purple swoosh is the only color in the chrome. Selection, focus and status never use it.</li><li><b>Float, don't frame.</b> Controls are glass pills over content, not toolbars with borders.</li><li><b>Motion is the feedback.</b> Everything follows the finger, can be interrupted, and settles on a spring.</li><li><b>Pebble Crew features only.</b> The reference screens set the look, never the feature list.</li></ol>`,
    ),
    section(
      'color',
      'Color',
      'Every color token in both themes. Change values only in <code>design/tokens.json</code>.',
      colors,
    ),
    section(
      'swoosh',
      'Swoosh',
      'One ribbon through the sidebar, continued faintly behind chats. It drifts over <code>swoosh-drift</code> and stands still with Reduce Motion.',
      swooshSection,
    ),
    section(
      'type',
      'Type',
      'System UI font (SF Pro on Apple). Phone sizes apply under 768 px; inputs never go below 16 px on touch.',
      table(['Token', 'Desktop', 'Phone', 'Sample'], typeRows),
    ),
    section(
      'shape',
      'Shape and elevation',
      `Base radius <code>${esc(tokens.radius)}</code>. Floating controls use glass: a translucent fill, a hairline and a soft shadow, over a 20 px backdrop blur.`,
      themes(
        () =>
          `<div class="stage small">${swoosh(tokens, 'backdrop', 'g')}<div class="pill glass">Glass pill</div><div class="radii"><span style="border-radius:calc(var(--radius) - 4px)">sm</span><span style="border-radius:calc(var(--radius) - 2px)">md</span><span style="border-radius:var(--radius)">lg</span><span style="border-radius:calc(var(--radius) + 4px)">xl</span><span style="border-radius:999px">pill</span></div></div>`,
      ),
    ),
    section(
      'motion',
      'Motion',
      'Springs move things; durations only fade and recolor. Animate transform and opacity only. Reduce Motion turns movement into short fades. Click a spring to play it.',
      `<h3>Springs</h3>${table(['Token', 'Value', 'Try it'], springRows)}<h3>Durations</h3>${table(['Token', 'Value', 'Use'], durationRows)}<p>Easing <code>ease-out</code>: <code>${esc(tokens.ease.out)}</code></p><h3>Gestures</h3>${table(['Token', 'Value'], gestureRows)}`,
    ),
    ...librarySections,
    section(
      'screens',
      'Approved screens',
      'The approved mockups that set the look. Build Pebble Crew features into these patterns.',
      screenBlocks,
    ),
    section(
      'icon',
      'App icon',
      'A white pebble on black with the app swoosh behind it, bleeding off the left and bottom edges.',
      `<div class="icon" role="img" aria-label="Pebble Crew app icon">${iconSvg.replace(/<!--[\s\S]*?-->/g, '')}</div>`,
    ),
  ].join('\n');

  const nav = [
    ['principles', 'Principles'],
    ['color', 'Color'],
    ['swoosh', 'Swoosh'],
    ['type', 'Type'],
    ['shape', 'Shape'],
    ['motion', 'Motion'],
    ...library.groups.map((g) => [groupId(g.file), g.title]),
    ['screens', 'Screens'],
    ['icon', 'Icon'],
  ]
    .map(([id, title]) => `<a href="#${id}">${title}</a>`)
    .join('');

  return `<!doctype html>
<!-- Generated from design/tokens.json by scripts/build-design-tokens.mjs. Do not edit. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pebble Crew design system</title>
<meta name="claude:search" content="Reference page for the Pebble Crew design system. It shows every color token in dark and light, the purple swoosh, type, shape, glass, motion springs you can play, chat components and the approved phone and desktop screens. A black, minimal style guide.">
<style>
.dark {
${declarations(dark)}
}
.light {
${declarations(light)}
}
${brandFontFace}
${css}</style>
</head>
<body>
<header><h1>Pebble Crew design system</h1><p>Generated from <code>design/tokens.json</code>. Rules: <a href="${designUrl}">DESIGN.md</a>.</p></header>
<nav>${nav}</nav>
<main>
${body}
</main>
<script>
// Plays each spring token with the same physics the app uses (mass 1).
for (const button of document.querySelectorAll('.spring-demo')) {
  button.addEventListener('click', () => {
    const k = Number(button.dataset.stiffness), c = Number(button.dataset.damping);
    const knob = button.firstElementChild, target = button.dataset.at === '1' ? 0 : button.clientWidth - 34;
    button.dataset.at = button.dataset.at === '1' ? '0' : '1';
    let x = Number(knob.dataset.x || 0), v = 0, last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      v += (-k * (x - target) - c * v) * dt; x += v * dt;
      knob.style.transform = 'translateX(' + x + 'px)'; knob.dataset.x = String(x);
      if (Math.abs(v) > 1 || Math.abs(x - target) > 0.5) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
</script>
</body>
</html>
`;
}
