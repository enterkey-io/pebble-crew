import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Swoosh } from '../../ui/Swoosh';

// Every value shown here is read from the live theme, so the page cannot drift
// from what the installed app renders.
const colorGroups: readonly { readonly title: string; readonly tokens: readonly string[] }[] = [
  {
    title: 'Surfaces',
    tokens: [
      'background',
      'rail',
      'card',
      'popover',
      'muted',
      'composer',
      'surface-hover',
      'surface-selected',
      'surface-raised',
      'bubble-owner',
    ],
  },
  {
    title: 'Text and lines',
    tokens: ['foreground', 'muted-foreground', 'secondary-foreground', 'border', 'input', 'ring'],
  },
  { title: 'Brand', tokens: ['swoosh-ink', 'swoosh-core', 'swoosh-glow'] },
  {
    title: 'Status',
    tokens: ['unread', 'attention', 'success', 'destructive', 'destructive-solid'],
  },
];
const typeScale = [
  ['text-caption', 'Caption · timestamps and role labels'],
  ['text-meta', 'Meta · previews and secondary lines'],
  ['text-ui', 'Interface · rows, menus and buttons'],
  ['text-chat', 'Chat · message text'],
] as const;
const metrics = [
  'radius',
  'swoosh-blur',
  'swoosh-rail-strength',
  'swoosh-backdrop-strength',
  'swoosh-drift',
  'motion-hover',
  'motion-overlay',
  'motion-panel',
] as const;

function useTokens<T extends HTMLElement>(names: readonly string[]) {
  const host = useRef<T>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  useLayoutEffect(() => {
    const read = () => {
      const style = getComputedStyle(host.current ?? document.documentElement);
      setValues(Object.fromEntries(names.map((n) => [n, style.getPropertyValue(`--${n}`).trim()])));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributeFilter: ['data-theme', 'class'] });
    return () => observer.disconnect();
  }, [names]);
  return [host, values] as const;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-10">
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Swatches({ tokens }: { tokens: readonly string[] }) {
  const [host, values] = useTokens<HTMLDivElement>(tokens);
  return (
    <div ref={host} className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
      {tokens.map((token) => (
        <figure key={token} className="m-0" data-token={token}>
          <div
            className="h-14 rounded-lg border border-border"
            style={{ background: `var(--${token})` }}
          />
          <figcaption className="mt-2 text-xs">
            <span className="block">{token}</span>
            <span className="text-muted-foreground tabular-nums">{values[token]}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function Metrics() {
  const [host, values] = useTokens<HTMLDListElement>(metrics);
  return (
    <dl ref={host} className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      {metrics.map((name) => (
        <div key={name} className="contents">
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="m-0 tabular-nums">{values[name]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FoundationsSpecimen() {
  return (
    <div data-specimen="foundations">
      <Group title="Swoosh">
        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <div className="relative isolate h-80 overflow-clip rounded-2xl bg-[var(--rail)] p-4">
            <Swoosh placement="rail" />
            <span className="pc-wordmark">Pebble Crew</span>
            <p className="mt-2 text-xs text-muted-foreground">Sidebar</p>
          </div>
          <div className="relative isolate h-80 overflow-clip rounded-2xl bg-background p-4">
            <Swoosh placement="backdrop" />
            <p className="text-xs text-muted-foreground">Behind chats</p>
          </div>
        </div>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          The only hue in the chrome. Selection, focus and controls stay neutral; avatar colors stay
          independent.
        </p>
      </Group>
      {colorGroups.map((group) => (
        <Group key={group.title} title={group.title}>
          <Swatches tokens={group.tokens} />
        </Group>
      ))}
      <Group title="Type">
        <p className="pc-wordmark mb-4 text-2xl">Pebble Crew</p>
        <ul className="m-0 list-none space-y-3 p-0">
          {typeScale.map(([token, label]) => (
            <li key={token} style={{ fontSize: `var(--${token})` }}>
              {label} <span className="text-muted-foreground">· {token}</span>
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Shape and motion">
        <Metrics />
      </Group>
    </div>
  );
}
