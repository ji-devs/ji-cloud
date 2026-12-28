// The wheel of a game with the buttons under it.
//
// Consumers: the games. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { WheelSound } from "../../../../contract/index";
import { routedOnCleanup } from "../../../../lib/routed";
import { TurnControls } from "../stage/turn-controls";
import { currentSound, disposeWheel, spinToOther, type WheelState } from "./wheel-state";
import { Wheel } from "./wheel";

const STR_NEXT = "Next letter";
const STR_PREVIOUS = "Previous letter";

export interface GameWheelProps {
  /** Read once. */
  readonly wheel: WheelState;
  /** Whether the student can turn it now. */
  readonly isLive: () => boolean;
  readonly letterOnly?: boolean;
  /** The middle was tapped. */
  readonly onHub: () => void;
}

export function GameWheel(props: GameWheelProps): JSX.Element {
  const wheel = untrack(() => props.wheel);
  routedOnCleanup(() => disposeWheel(wheel));
  const isLetterOnly = (): boolean => props.letterOnly === true;
  const shown = (): WheelSound => (isLetterOnly() ? { letter: currentSound(wheel).letter, vowel: null } : currentSound(wheel));
  return (
    <Wheel
      turning={wheel.turning}
      letters={wheel.letters}
      vowels={wheel.vowels}
      sound={shown()}
      showEnglish={wheel.showEnglish}
      letterOnly={isLetterOnly()}
      isLive={() => props.isLive()}
      onHub={() => props.onHub()}
    />
  );
}

export function WheelControls(props: { readonly wheel: WheelState; readonly isLive: () => boolean; readonly hasSpin?: boolean }): JSX.Element {
  const { wheel, hasSpin } = untrack(() => ({ wheel: props.wheel, hasSpin: props.hasSpin }));
  return <TurnControls turning={wheel.turning} isLive={() => props.isLive()} next={STR_NEXT} previous={STR_PREVIOUS} onSpin={hasSpin === true ? () => spinToOther(wheel) : undefined} />;
}
