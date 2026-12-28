// The drawings on the settings of a Say It, on the 64 × 64 tile of the settings buttons.
//
// Consumers: ./settings-step.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";

const Letter = (props: { readonly text: string; readonly size?: number }): JSX.Element => (
  <text x="32" y="33" text-anchor="middle" dominant-baseline="central" fill="currentColor" font-family="Poppins, sans-serif" font-size={String(props.size ?? 30)} font-weight="700">
    {props.text}
  </text>
);

/** How each says the end of the same word: Shabbat and Shabbos. */
export const IsraeliIcon = (): JSX.Element => <Letter text="-at" size={24} />;
export const AshkenaziIcon = (): JSX.Element => <Letter text="-os" size={24} />;

export const OneTryIcon = (): JSX.Element => <Letter text="1" />;

export const PassMarkIcon = (): JSX.Element => <path d="m18 33 10 10 19-21" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />;

export const NoPassMarkIcon = (): JSX.Element => <path d="M20 32h24" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" />;
