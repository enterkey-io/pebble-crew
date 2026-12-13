import { useId } from 'react';
import tokens from '../../../../design/tokens.json';

/**
 * The ambient brand layer: one calm deep-purple ribbon. It is decoration only,
 * so it is hidden from assistive technology, takes no input, and draws below
 * its host's content. Its geometry, colors and strength are design tokens
 * (`design/tokens.json`), so the web app, the icon and native clients share one
 * curve family.
 *
 * `rail` sweeps down through the sidebar. `backdrop` continues the same curve
 * faintly behind the conversation.
 */
export type SwooshPlacement = keyof (typeof tokens)['swoosh-shape'];

type Shape = {
  viewBox: string;
  stroke: number;
  paths: string[];
  secondary?: { stroke: number; opacity: number };
};

export function Swoosh({ placement }: { placement: SwooshPlacement }) {
  const shape: Shape = tokens['swoosh-shape'][placement];
  const id = useId();
  const gradient = `${id}-ribbon`;
  return (
    <svg
      className="pc-swoosh"
      data-placement={placement}
      aria-hidden="true"
      focusable="false"
      viewBox={shape.viewBox}
      preserveAspectRatio="xMinYMin slice"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--swoosh-ink)" stopOpacity="0" />
          <stop offset="0.35" stopColor="var(--swoosh-core)" />
          <stop offset="0.6" stopColor="var(--swoosh-glow)" />
          <stop offset="1" stopColor="var(--swoosh-ink)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {shape.paths.map((d, i) => {
        const secondary = i > 0 ? shape.secondary : undefined;
        return (
          <path
            key={d}
            d={d}
            data-ribbon={i}
            stroke={`url(#${gradient})`}
            strokeWidth={secondary?.stroke ?? shape.stroke}
            opacity={secondary?.opacity}
          />
        );
      })}
    </svg>
  );
}
