// A vowel by itself: its mark at a dotted circle that stands for the letter. Drawn, since the marks of a font are too small.
//
// It takes about 60 × 70 units around 0, 0. Consumers: ./wheel.tsx, module/kinds/alef-bet-wheel/edit/base/sidebar/wheel-parts.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { WheelVowel } from "../../../../contract/index";

const Dot = (props: { readonly x: number; readonly y: number; readonly r?: number }): JSX.Element => <circle cx={props.x} cy={props.y} r={props.r ?? 9} />;

const MARKS: Readonly<Record<WheelVowel, () => JSX.Element>> = {
  Kamatz: () => <path d="M-20.5 6h41a5.5 5.5 0 0 1 0 11h-15v11.5a5.5 5.5 0 0 1-11 0V17h-15a5.5 5.5 0 0 1 0-11z" />,
  Patach: () => <rect x="-26" y="10" width="52" height="11" rx="5.5" />,
  Tsere: () => <><Dot x={-16} y={15} /><Dot x={16} y={15} /></>,
  Segol: () => <><Dot x={-15} y={8} /><Dot x={15} y={8} /><Dot x={0} y={28} /></>,
  Chirik: () => <Dot x={0} y={16} r={10} />,
  Cholam: () => <Dot x={-23} y={-29} />,
};

export interface VowelMarkProps {
  /** Read once. */
  readonly vowel: WheelVowel;
  /** Colors. */
  readonly circle: string;
  readonly mark: string;
}

export function VowelMark(props: VowelMarkProps): JSX.Element {
  const Mark = untrack(() => MARKS[props.vowel]);
  return (
    <>
      <circle cx="0" cy="-14" r="16" fill="none" stroke={props.circle} stroke-width="4" stroke-dasharray="5 5" />
      <g fill={props.mark}>
        <Mark />
      </g>
    </>
  );
}
