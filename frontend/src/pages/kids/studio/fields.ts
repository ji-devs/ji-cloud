// The boxes that are typed into: which one the Hebrew keyboard uses, and moving to a new one
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:27-28,289-331).
//
// Consumers: every view of pages/kids/studio with a box. Cases: studio.test.tsx, cards.test.tsx.
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../../lib/routed";

/** On the field that the Hebrew keyboard types into: the last one that was used. */
const TYPING = "typing";

// Legacy behavior: there is none until a field was used, nor after its row was made anew
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:293, PB-Q-kids-studio-16).
export function typingField(): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.${TYPING}`);
}

/** The ref that marks the field when it's used. */
export const rememberTyping = onCapture("focus", ({ target }) => {
  if (!(target instanceof HTMLElement)) return;
  document.querySelector(`.${TYPING}`)?.classList.remove(TYPING);
  target.classList.add(TYPING);
});

/** Until the row is on the page (dom.rs:320) */
const FOCUS_DELAY_MS = 50;

/**
 * Moves to the first box of a row that was just added. `added` counts them. Call it in a component body; it gives the
 * ref of the list.
 *
 * Legacy behavior: after one row was added, the list moves there again each time it is shown
 * (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:318, PB-Q-kids-studio-21).
 */
export function focusNew(added: Mutable<number>): (list: HTMLElement) => void {
  let list: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isDue = false;
  // One at a time: a row that is added meanwhile gets its own wait afterwards.
  const wait = (): void => {
    isDue = false;
    timer = setTimeout(() => {
      timer = undefined;
      const box = list?.querySelector('li:last-child [data-slot="box"]');
      if (box instanceof HTMLElement) box.focus();
      if (isDue) wait();
    }, FOCUS_DELAY_MS);
  };
  routedEffect(
    // Boxed: the same number counts again when the list is shown again.
    () => ({ count: added.signal() }),
    ({ count }) => {
      if (count === 0) return;
      if (timer === undefined) wait();
      else isDue = true;
    },
  );
  routedOnCleanup(() => clearTimeout(timer));
  return (element) => {
    list = element;
  };
}
