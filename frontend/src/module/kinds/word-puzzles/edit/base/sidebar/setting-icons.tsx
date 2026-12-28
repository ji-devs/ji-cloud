// The drawings on the settings of a puzzle that no other activity has, on the 64 × 64 tile of the settings buttons.
//
// Consumers: ./play-settings.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";

function Lines(props: { readonly d: string; readonly width?: number }): JSX.Element {
  return <path d={props.d} fill="none" stroke="currentColor" stroke-width={props.width ?? 4} stroke-linecap="round" stroke-linejoin="round" />;
}

function Letter(props: { readonly x: number; readonly y: number; readonly size?: number; readonly children: string }): JSX.Element {
  return (
    <text x={props.x} y={props.y} fill="#fff" font-family="Poppins, sans-serif" font-size={String(props.size ?? 14)} font-weight="700" text-anchor="middle">
      {props.children}
    </text>
  );
}

const Bulb = (): JSX.Element => (
  <>
    <path d="M32 11a15 15 0 0 0-9 27c1.7 1.3 2.5 2.8 2.5 5h13c0-2.2.8-3.7 2.5-5a15 15 0 0 0-9-27z" fill="currentColor" />
    <Lines d="M27 48h10M29.5 53h5" width={3.5} />
  </>
);

export const WordsIcon = (): JSX.Element => <Lines d="M15 20h.01M24 20h25M15 32h.01M24 32h18M15 44h.01M24 44h22" width={5} />;

export const PicturesIcon = (): JSX.Element => (
  <>
    <rect x="12" y="16" width="40" height="32" rx="5" fill="currentColor" />
    <circle cx="23" cy="26" r="4" fill="#fff" />
    <path d="M17 43l10-10 6 6 7-9 8 13z" fill="#fff" />
  </>
);

export const SoundIcon = (): JSX.Element => (
  <>
    <path d="M31 16 20 25h-7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7l11 9a2 2 0 0 0 3-1.500v-29A2 2 0 0 0 31 16z" fill="currentColor" />
    <Lines d="M41 25a10 10 0 0 1 0 14M47 19a18 18 0 0 1 0 26" />
  </>
);

export const CluesIcon = (): JSX.Element => (
  <>
    <path d="M17 13h30a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H33L22 52v-9h-5a6 6 0 0 1-6-6V19a6 6 0 0 1 6-6z" fill="currentColor" />
    <Letter x={32} y={36} size={22}>?</Letter>
  </>
);

/** An arrow, turned by `angle` degrees from pointing right. */
export const ArrowIcon = (props: { readonly angle: number }): JSX.Element => (
  <g transform={`rotate(${props.angle} 32 32)`}>
    <Lines d="M15 32h33M36 19l13 13-13 13" width={6} />
  </g>
);

/** All squares filled, then the check. */
export const CheckAtEndIcon = (): JSX.Element => (
  <>
    <Lines d="M12 25h9M27.5 25h9M43 25h9" width={9} />
    <Lines d="M22 43l7 7 13-13" width={5} />
  </>
);

/** Each square has its check. */
export const CheckAsTypedIcon = (): JSX.Element => (
  <>
    <rect x="10" y="22" width="20" height="20" rx="4" fill="currentColor" />
    <rect x="35.5" y="23.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="3" />
    <path d="M15 32l4 4 7-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
  </>
);

export const CountUpIcon = (): JSX.Element => (
  <>
    <circle cx="28" cy="35" r="16" fill="none" stroke="currentColor" stroke-width="4" />
    <Lines d="M28 26v9l6 4M24 13h8M50 30V14M44 20l6-6 6 6" />
  </>
);

export const HintsIcon = Bulb;

export const HintsOffIcon = (): JSX.Element => (
  <>
    <Bulb />
    <path d="M14 15l36 36" stroke="#fff" stroke-width="9" stroke-linecap="round" />
    <Lines d="M14 15l36 36" />
  </>
);
