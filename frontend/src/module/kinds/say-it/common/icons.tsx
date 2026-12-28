// The line icons of Say It, in the color of the text around them.
//
// Consumers: ./stage.tsx, ../edit, ../play. Cases: none of its own.
import type { JSX } from "@solidjs/web";

const ICONS = {
  speaker: () => <path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />,
  mic: () => (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  play: () => <path d="M7 4.5v15l13-7.5z" fill="currentColor" />,
  stop: () => <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
  next: () => <path d="m9 6 6 6-6 6" />,
  back: () => <path d="m15 6-6 6 6 6" />,
  up: () => <path d="m6 15 6-6 6 6" />,
  down: () => <path d="m6 9 6 6 6-6" />,
  check: () => <path d="m5 12 5 5 9-10" />,
  close: () => <path d="M6 6l12 12M18 6 6 18" />,
  sparkle: () => <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
} satisfies Record<string, () => JSX.Element>;

export interface IconProps {
  readonly name: keyof typeof ICONS;
  /** Its width and height are the style sheet's. */
  readonly class?: string | undefined;
}

export function Icon(props: IconProps): JSX.Element {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {ICONS[props.name]()}
    </svg>
  );
}
