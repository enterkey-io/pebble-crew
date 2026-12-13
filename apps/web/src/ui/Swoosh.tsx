import { useId } from 'react';

/**
 * The ambient brand layer: one calm deep-purple ribbon. It is decoration only,
 * so it is hidden from assistive technology, takes no input, and draws below
 * its host's content. Colors and strength come from the `--swoosh-*` tokens in
 * foundation.css; geometry is fixed so every surface shares one curve family.
 *
 * `rail` sweeps down through the sidebar. `backdrop` continues the same curve
 * faintly behind the conversation.
 */
export type SwooshPlacement = 'rail' | 'backdrop';

const ribbons: Record<SwooshPlacement, readonly string[]> = {
  rail: [
    'M -40 780 C 80 660, 170 540, 250 430 S 370 250, 470 220',
    'M -40 880 C 120 780, 260 650, 470 560',
  ],
  backdrop: ['M -80 220 C 180 240, 380 420, 640 520 S 1000 580, 1280 470'],
};

const viewBoxes: Record<SwooshPlacement, string> = {
  rail: '0 0 400 900',
  backdrop: '0 0 1200 900',
};

export function Swoosh({ placement }: { placement: SwooshPlacement }) {
  const id = useId();
  const gradient = `${id}-ribbon`;
  return (
    <svg
      className="pc-swoosh"
      data-placement={placement}
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxes[placement]}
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
      {ribbons[placement].map((d, i) => (
        <path key={d} d={d} data-ribbon={i} stroke={`url(#${gradient})`} />
      ))}
    </svg>
  );
}
