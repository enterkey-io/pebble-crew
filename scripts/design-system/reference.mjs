// Renders docs/design/index.html, the visual reference for DESIGN.md. Every
// color, size, curve and timing on the page comes from design/tokens.json, so
// the page cannot drift from the app. Screens are the approved mockups.
import { declarations, flatten } from './tokens.mjs';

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
  return `<svg class="swoosh ${placement}" viewBox="${shape.viewBox}" preserveAspectRatio="xMinYMin slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--swoosh-ink)" stop-opacity="0"/><stop offset=".35" stop-color="var(--swoosh-core)"/><stop offset=".6" stop-color="var(--swoosh-glow)"/><stop offset="1" stop-color="var(--swoosh-ink)" stop-opacity="0"/></linearGradient></defs>${paths}</svg>`;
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

  const components = themes(
    () => `<div class="demo">
  <div class="time">Today 9:41</div>
  <div class="row start"><div class="bubble pebble">I drafted the plan. Want the short version?</div>
    <div class="hover-actions" aria-hidden="true"><span>☺</span><span>↩</span><span>•••</span></div></div>
  <div class="row end"><div class="bubble owner">Yes, short please.</div></div>
  <div class="new"><span>NEW</span></div>
  <div class="row start"><div class="bubble pebble">Three steps: review, pick, share.</div></div>
  <div class="approval"><strong>Run a command?</strong><code>npm run check</code><div class="actions"><span class="round no">✕</span><span class="round yes">✓</span></div></div>
  <div class="composer"><div class="quote">“Three steps: review, pi…” <span>✕</span></div><div class="field"><span class="plus">+</span><span class="placeholder">Reply…</span><span class="send">↑</span></div></div>
</div>
<div class="demo">
  <div class="pill glass"><span class="dot"></span>Arlo · Team lead</div>
  <div class="chips"><span class="chip on">All</span><span class="chip">Media</span><span class="chip">Files</span></div>
  <div class="group"><div class="item">Library<span>12</span></div><div class="item">Routines<span>3</span></div><div class="item">Computer<span>Asleep</span></div></div>
  <div class="search glass">Search</div>
</div>`,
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
    section(
      'components',
      'Components and patterns',
      `Bubbles, the quiet-gap time (only after ${tokens.chat['time-gap-minutes']} minutes or a new day), the NEW divider, desktop hover actions, approval cards, the composer with a reply quote, pills, chips and grouped lists.`,
      components,
    ),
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
    'principles',
    'color',
    'swoosh',
    'type',
    'shape',
    'motion',
    'components',
    'screens',
    'icon',
  ]
    .map((id) => `<a href="#${id}">${id[0].toUpperCase()}${id.slice(1)}</a>`)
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
* { box-sizing: border-box; }
body { margin: 0; background: #000; color: #f2f1f5; font: 15px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
header { padding: 48px 40px 16px; max-width: 1200px; margin: auto; }
header h1 { margin: 0; font-size: 34px; letter-spacing: -0.02em; }
header p { color: #a9a7b2; margin: 6px 0 0; }
nav { position: sticky; top: 0; z-index: 5; display: flex; gap: 6px; flex-wrap: wrap; padding: 12px 40px; background: rgba(0,0,0,.72); backdrop-filter: blur(20px); border-bottom: 1px solid #1c1b22; }
nav a { color: #f2f1f5; text-decoration: none; padding: 5px 12px; border-radius: 999px; background: #18171d; font-size: 13px; }
main { max-width: 1200px; margin: auto; padding: 0 40px 80px; }
section { padding-top: 48px; }
h2 { font-size: 24px; margin: 0 0 4px; }
h3 { font-size: 15px; color: #a9a7b2; margin: 28px 0 10px; font-weight: 600; }
.intro { color: #a9a7b2; margin: 0 0 16px; max-width: 760px; }
a { color: #b9a8f5; }
code { font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 860px) { .pair { grid-template-columns: 1fr; } }
.theme { background: var(--background); color: var(--foreground); border-radius: 18px; padding: 16px; border: 1px solid #1c1b22; overflow: hidden; }
.label { margin: 0 0 12px; font-size: 12px; color: var(--muted-foreground); text-transform: uppercase; letter-spacing: .06em; }
.swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.swatch { display: grid; grid-template-columns: 34px 1fr; column-gap: 10px; align-items: center; }
.swatch span { grid-row: span 2; width: 34px; height: 34px; border-radius: 10px; box-shadow: inset 0 0 0 1px var(--border); }
.swatch code { font-size: 11.5px; }
.swatch small { color: var(--muted-foreground); font-size: 11px; }
.stage { position: relative; height: 320px; border-radius: 14px; overflow: hidden; display: grid; grid-template-columns: 38% 1fr; isolation: isolate; }
.stage.small { height: 180px; display: flex; align-items: center; justify-content: center; gap: 24px; flex-wrap: wrap; }
.stage-rail { position: relative; isolation: isolate; overflow: hidden; background: var(--rail); border-right: 1px solid var(--border); }
.stage-chat { position: relative; isolation: isolate; overflow: hidden; }
.swoosh { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; filter: blur(var(--swoosh-blur)); fill: none; stroke-linecap: round; transform-origin: 0 100%; animation: drift var(--swoosh-drift) ease-in-out infinite alternate; }
.swoosh.rail { opacity: var(--swoosh-rail-strength); }
.swoosh.backdrop { opacity: var(--swoosh-backdrop-strength); mask-image: linear-gradient(to right, #000, transparent 90%); }
@keyframes drift { to { transform: translate3d(2%, -3%, 0) rotate(-2deg); } }
@media (prefers-reduced-motion: reduce) { .swoosh { animation: none; } }
table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #1c1b22; vertical-align: middle; }
th { color: #85838e; font-weight: 500; font-size: 12px; }
.spring-demo { width: 220px; height: 34px; border-radius: 999px; background: #18171d; border: 0; position: relative; cursor: pointer; }
.spring-demo span { position: absolute; left: 4px; top: 4px; width: 26px; height: 26px; border-radius: 50%; background: #f2f1f5; }
.fade-demo { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #18171d; transition-property: background-color, color; }
.fade-demo:hover { background: #f2f1f5; color: #0b0b0d; }
.principles li { margin: 6px 0; }
.glass { background: var(--glass); border: 1px solid var(--glass-border); box-shadow: var(--shadow-glass); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); }
.pill { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; font-size: var(--text-ui); }
.dot { width: 22px; height: 22px; border-radius: 50%; background: var(--foreground); }
.radii { display: flex; gap: 10px; }
.radii span { width: 52px; height: 52px; display: grid; place-items: center; background: var(--secondary); color: var(--muted-foreground); font-size: 11px; }
.demo { display: flex; flex-direction: column; gap: 10px; padding: 8px 4px 16px; font-size: var(--text-chat); }
.demo + .demo { border-top: 1px solid var(--border); padding-top: 16px; }
.row { display: flex; align-items: center; gap: 8px; }
.row.end { justify-content: flex-end; }
.bubble { padding: 8px 12px; border-radius: 18px; max-width: 75%; }
.bubble.owner { background: var(--bubble-owner); color: var(--bubble-owner-foreground); }
.bubble.pebble { background: var(--bubble-pebble); }
.hover-actions { display: flex; gap: 10px; color: var(--muted-foreground); font-size: 13px; }
.time { text-align: center; color: var(--muted-foreground); font-size: var(--text-caption); }
.new { display: flex; align-items: center; gap: 10px; color: var(--unread); font-size: 11px; font-weight: 600; }
.new::before, .new::after { content: ''; flex: 1; height: 1px; background: var(--unread); opacity: .5; }
.approval { background: var(--card); border: 1px solid var(--border); border-radius: 18px; padding: 12px 14px; display: grid; gap: 6px; }
.approval .actions { display: flex; gap: 8px; justify-content: flex-end; }
.round { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--secondary); }
.round.yes { background: var(--primary); color: var(--primary-foreground); }
.composer { background: var(--composer); border: 1px solid var(--composer-border); border-radius: 22px; padding: 8px 10px; }
.quote { font-size: var(--text-meta); color: var(--muted-foreground); padding: 2px 4px 6px; display: flex; gap: 8px; }
.field { display: flex; align-items: center; gap: 10px; }
.plus, .send { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--secondary); }
.send { background: var(--primary); color: var(--primary-foreground); margin-left: auto; }
.placeholder { color: var(--muted-foreground); }
.chips { display: flex; gap: 6px; }
.chip { padding: 5px 12px; border-radius: 999px; background: var(--secondary); font-size: var(--text-meta); }
.chip.on { background: var(--primary); color: var(--primary-foreground); }
.group { background: var(--card); border-radius: 14px; overflow: hidden; }
.item { display: flex; justify-content: space-between; padding: 11px 14px; border-bottom: 1px solid var(--border); font-size: var(--text-ui); }
.item:last-child { border-bottom: 0; }
.item span { color: var(--muted-foreground); }
.search { border-radius: 999px; padding: 10px 16px; color: var(--muted-foreground); }
.shots { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 6px; }
.shots figure { margin: 0; flex: 0 0 auto; }
.shots.phone img { width: 190px; }
.shots.desktop img { width: 460px; }
.shots img { display: block; border-radius: 14px; border: 1px solid var(--border); }
figcaption { font-size: 12px; color: var(--muted-foreground); margin-top: 6px; text-transform: capitalize; }
.icon { width: 180px; height: 180px; border-radius: 40px; overflow: hidden; }
.icon svg { display: block; width: 100%; height: 100%; }
</style>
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
