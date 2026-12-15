import { useId } from 'react';
import tokens from '../../../../design/tokens.json';
import { PHONE_QUERY, useMedia } from './motion';

/**
 * The ambient brand layer: one calm deep-purple ribbon. It is decoration only,
 * so it is hidden from assistive technology, takes no input, and draws below
 * its host's content. Its geometry, colors and strength are design tokens
 * (`design/tokens.json`), so the web app, the icon and native clients share one
 * curve family.
 *
 * `rail` sweeps down through the sidebar. `backdrop` continues the same curve
 * faintly behind the conversation. A shape may carry a `phone` geometry: a phone
 * page is tall and narrow, so a wide shape would leave only its faded ends on screen.
 */
export type SwooshPlacement = keyof (typeof tokens)['swoosh-shape'];

type Geometry = {
  viewBox: string;
  /** Which part of the shape stays on screen when the host crops it. Default: top left. */
  anchor?: string;
  /** Evens out a geometry that reads stronger than its siblings at the same strength. */
  opacity?: number;
  stroke: number;
  paths: string[];
  secondary?: { stroke: number; opacity: number };
};
type Shape = Geometry & { phone?: Geometry };

export function Swoosh({ placement }: { placement: SwooshPlacement }) {
  const phone = useMedia(PHONE_QUERY);
  const base: Shape = tokens['swoosh-shape'][placement];
  const shape: Geometry = (phone && base.phone) || base;
  const id = useId();
  const gradient = `${id}-ribbon`;
  return (
    <svg
      className="pc-swoosh"
      data-placement={placement}
      aria-hidden="true"
      focusable="false"
      viewBox={shape.viewBox}
      preserveAspectRatio={`${shape.anchor ?? 'xMinYMin'} slice`}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--swoosh-ink)" stopOpacity="0" />
          <stop offset="0.35" stopColor="var(--swoosh-core)" />
          <stop offset="0.6" stopColor="var(--swoosh-glow)" />
          <stop offset="1" stopColor="var(--swoosh-ink)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g opacity={shape.opacity}>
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
      </g>
    </svg>
  );
}
