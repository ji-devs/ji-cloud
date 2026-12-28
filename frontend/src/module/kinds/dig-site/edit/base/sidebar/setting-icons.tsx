// The drawings on the settings of a Dig Site, on the 64 × 64 tile of the settings buttons.
//
// Consumers: ./settings-step.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";

const Speaker = (): JSX.Element => <path d="M26 18 15 27H7v12h8l11 9z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />;

const STAR = "M0-13 3.8-4.6 13-3.6 6.2 2.7 8 12 0 7.3-8 12-6.2 2.7-13-3.6-3.8-4.6Z";

export const PointsIcon = (): JSX.Element => <path d={STAR} fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" transform="translate(32 33) scale(1.6)" />;

/** The recording first, then the points. */
export const ListenIcon = (): JSX.Element => (
  <>
    <g transform="translate(0 2) scale(0.92)">
      <Speaker />
    </g>
    <path d="M30 24a11 11 0 0 1 0 15" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
    <path d={STAR} fill="currentColor" transform="translate(48 33) scale(0.95)" />
  </>
);

export const SpeakerIcon = (): JSX.Element => (
  <>
    <g transform="translate(5 -1)">
      <Speaker />
    </g>
    <path d="M40 24a11 11 0 0 1 0 16M47 17a20 20 0 0 1 0 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
  </>
);

export const TextIcon = (): JSX.Element => (
  <>
    <g transform="translate(1 2) scale(0.92)">
      <Speaker />
    </g>
    <path d="M36 21h22M36 32h22M36 43h14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" />
  </>
);
