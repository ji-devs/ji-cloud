// The line icons of the Word Puzzles screens.
//
// Owns: the icons of elements/src/module/word-puzzles/shared.ts:67-139, but for the star.
// Consumers: the components of kinds/word-puzzles. Cases: none of its own.
import type { JSX } from "@solidjs/web";

/** What each icon draws, and its stroke where that is not 2. */
const ICONS = {
  speaker: () => <Speaker fill="none" />,
  speakerFilled: () => <Speaker fill="currentColor" />,
  check: () => <path d="M5 12l5 5L20 7" />,
  bulb: () => <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />,
  backspace: () => (
    <>
      <path d="M21 5H9l-6 7 6 7h12z" />
      <path d="m12 9 6 6M18 9l-6 6" />
    </>
  ),
  mic: () => (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  picture: () => (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-5-5-8 8" />
    </>
  ),
  close: () => <path d="M6 6l12 12M18 6 6 18" />,
  refresh: () => (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </>
  ),
  sparkle: () => <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  shuffle: () => (
    <>
      <path d="M3 6h4l10 12h4M3 18h4l3-3.6M14 9.6 17 6h4" />
      <path d="m19 4 2 2-2 2M19 16l2 2-2 2" />
    </>
  ),
} satisfies Record<string, () => JSX.Element>;

function Speaker(props: { readonly fill: string }): JSX.Element {
  return (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" fill={props.fill} />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </>
  );
}

export interface IconProps {
  readonly name: keyof typeof ICONS;
  /** Width and height in px, where the style sheet sets none. */
  readonly size: number;
  readonly class?: string | undefined;
}

export function Icon(props: IconProps): JSX.Element {
  return (
    <svg
      class={props.class}
      width={props.size}
      height={props.size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={props.name === "check" ? 3 : 2}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {ICONS[props.name]()}
    </svg>
  );
}
