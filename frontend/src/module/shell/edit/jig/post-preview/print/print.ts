// The print frame: an iframe of no size whose document is printed and which goes when the print dialog closes.
//
// Owns: print (components/src/module/_common/edit/jig/post_preview/print/mod.rs). The old frame loaded the elements bundle and
// waited for it; here the caller fills the document at once.
// Consumers: cards.tsx, screenshot.ts. Cases: print.test.tsx.
import { unwrapJi } from "../../../../../../lib/crash";

/** The least time the frame gets to load its styles, pictures and fonts (mod.rs:48), and the most for its pictures. */
export const PRINT_DELAY_MS = 1_000;
export const PRINT_TIMEOUT_MS = 20_000;

export type PrintWindow = Window & typeof globalThis;

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** A picture that cannot be loaded does not hold back the rest. */
function pictureEnd(picture: HTMLImageElement): Promise<void> {
  if (picture.complete) return Promise.resolve();
  return new Promise((resolve) => {
    for (const end of ["load", "error"]) picture.addEventListener(end, () => resolve(), { once: true });
  });
}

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
  await Promise.race([Promise.all([...view.document.images].map(pictureEnd)), wait(PRINT_TIMEOUT_MS)]);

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
