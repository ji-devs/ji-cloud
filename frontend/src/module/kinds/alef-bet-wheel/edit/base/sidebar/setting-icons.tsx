// The drawings on the wheel's settings, on the 64 × 64 tile of the settings buttons.
//
// Consumers: ./play-settings.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import { IconText } from "../../../../../groups/wheel/edit/settings-lines";

export const SoundIcon = (): JSX.Element => (
  <>
    <path d="M30 16 19 25h-8v14h8l11 9z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
    <path d="M40 25a10 10 0 0 1 0 14M46 19a18 18 0 0 1 0 26" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
  </>
);

export const NumberIcon = (props: { readonly children: string }): JSX.Element => (
  <>
    <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" stroke-width="4" />
    <IconText y={39} size={props.children.length > 2 ? 17 : 20}>{props.children}</IconText>
  </>
);

/** A balloon, with a stripe under it for each step of its speed. */
export const SpeedIcon = (props: { readonly speed: 1 | 2 | 3 }): JSX.Element => (
  <>
    <ellipse cx="32" cy="22" rx="14" ry="16" fill="currentColor" />
    <path d="M28 38h8l-4 5z" fill="currentColor" />
    <path d={["M32 47v11", "M24 46v10M40 46v10", "M20 44v10M32 47v11M44 44v10"][props.speed - 1]} fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
  </>
);

export const PairIcon = (props: { readonly children: string }): JSX.Element => <IconText y={43} size={28}>{props.children}</IconText>;

const SKIP = "M14 18l14 14-14 14M30 18l14 14-14 14M50 18v28";

export const SkipIcon = (): JSX.Element => <path d={SKIP} fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />;

export const NoSkipIcon = (): JSX.Element => (
  <>
    <path d={SKIP} fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.45" />
    <path d="M12 52 52 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" />
  </>
);

export const SliderIcon = (): JSX.Element => (
  <>
    <rect x="6" y="25" width="52" height="14" rx="7" fill="none" stroke="currentColor" stroke-width="4" />
    <circle cx="40" cy="32" r="12" fill="currentColor" />
  </>
);

export const ButtonIcon = (): JSX.Element => (
  <>
    <rect x="8" y="18" width="48" height="28" rx="14" fill="none" stroke="currentColor" stroke-width="4" />
    <path d="M28 25v14l11-7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
  </>
);
