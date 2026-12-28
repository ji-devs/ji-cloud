// The arrow keys of a game turn its wheel wherever the focus is in the game, as on a button that was just pressed. A
// select has its own use for them.
//
// The JIG player goes to another activity with an arrow key that nothing used, so it must not get one of a student who is
// playing. Before the student has touched the game, the arrows are still the player's.
// Consumers: ./stage.tsx (listens), ../drawing/wheel-drawing.tsx (turns). Cases:
// module/kinds/alef-bet-wheel/build-the-sound/arrow-keys.test.tsx.
import { createContext } from "solid-js";

type KeyHandler = (event: KeyboardEvent) => void;

export interface StageKeys {
  /** Of the wheel on the stage now. */
  turn: KeyHandler | undefined;
}

/** null: a wheel without a stage. */
export const StageKeysContext = createContext<StageKeys | null>(null);

/** Returns the removal. */
export function listenToKeys(stage: HTMLElement, keys: StageKeys): () => void {
  let isInUse = false;
  const isInside = ({ target }: Event): boolean => target instanceof Node && stage.contains(target);
  const onUse = (event: Event): void => {
    isInUse = isInside(event);
  };
  const onKey = (event: KeyboardEvent): void => {
    // A button that goes away once it is pressed leaves the focus to the page.
    const isOurs = (isInside(event) && !(event.target instanceof HTMLSelectElement)) || (isInUse && event.target === document.body);
    if (isOurs && !event.defaultPrevented) keys.turn?.(event);
  };
  document.addEventListener("focusin", onUse);
  document.addEventListener("pointerdown", onUse);
  document.addEventListener("keydown", onKey);
  return () => {
    document.removeEventListener("focusin", onUse);
    document.removeEventListener("pointerdown", onUse);
    document.removeEventListener("keydown", onKey);
  };
}
