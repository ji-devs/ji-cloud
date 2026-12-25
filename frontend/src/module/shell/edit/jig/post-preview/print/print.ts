// The print frame: an iframe of no size whose document is printed and which goes when the print dialog closes.
//
// Owns: print (components/src/module/_common/edit/jig/post_preview/print/mod.rs). The old frame loaded the elements bundle and
// waited for it; here the caller fills the document at once.
// Legacy behavior: mod.rs:46-48 (PB-T105-print-fixed-wait): the frame prints one second after it is filled, whether its pictures and
// fonts are there or not.
// Consumers: cards.tsx, screenshot.ts. Cases: print.test.tsx.
import { unwrapJi } from "../../../../../../lib/crash";

/** The frame's time to load its styles, pictures and fonts (mod.rs:48). */
export const PRINT_DELAY_MS = 1_000;

export type PrintWindow = Window & typeof globalThis;

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Prints what `fill` puts into the frame's document. `fill` may return what to do once the frame is gone. */
export async function printInFrame(fill: (view: PrintWindow) => (() => void) | void): Promise<void> {
  const { body } = document;
  const frame = document.createElement("iframe");
  frame.style.height = "0";
  frame.style.width = "0";
  frame.style.border = "0";
  body.appendChild(frame);

  // Firefox: the frame gets its document only after a turn of the event loop.
  await wait(0);
  const view: PrintWindow = unwrapJi(frame.contentDocument?.defaultView);
  const dispose = fill(view);
  await wait(PRINT_DELAY_MS);

  view.addEventListener(
    "afterprint",
    () => {
      frame.remove();
      dispose?.();
    },
    { once: true },
  );
  view.print();
}
