// The preview of the printed student cards, and their printing
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:263-311).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Class } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { CARDS_PER_PAGE, cardsDocument, pageCount } from "../../../../ui/kidzone/cards";
import { copyLinks } from "../actions";
import styles from "../kidzones.module.css";
import { CancelButton } from "../parts/cancel-button";
import { Icon } from "../parts/icon";
import type { KidZonesState } from "../state";
import { say } from "../window";

const STR_FRAME = "Preview of the cards";
const STR_LINK_HINT =
  "To get a direct link to the student’s KidZone, click the Copy link button. Be careful who you send it to - only the student and their family!";
const STR_HINT = "To keep a PDF, choose “Save as PDF” in the print window. If a card is cut off, set margins to “None” and scale to 100%.";
const STR_ONE_CARD = "1 card on an A4 page. Print it, then cut along the dashed line.";
const STR_CLOSE = "Close";
const STR_PRINT = "Print";
const STR_NOT_PRINTED = "Printing didn’t start. Try again in another browser.";

function countText(count: number): string {
  if (count === 1) return STR_ONE_CARD;
  const pages = pageCount(count);
  return `${count} cards on ${pages} A4 ${pages === 1 ? "page" : "pages"}, ${CARDS_PER_PAGE} to a page. Print them, then cut along the dashed lines.`;
}

function print(target: Window | null | undefined): boolean {
  if (!target) return false;
  target.focus();
  try {
    target.print();
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
  return true;
}

export function CardsWindow(props: { state: KidZonesState; classroom: Class }): JSX.Element {
  const { state, classroom } = props;
  const isReady = createMutable(false);
  let frame: HTMLIFrameElement | undefined;
  const load = (): void => {
    const preview = frame?.contentDocument;
    if (preview) copyLinks(state, preview);
    isReady.set(true);
  };
  const printCards = (): void => {
    if (!print(frame?.contentWindow)) say(state, STR_NOT_PRINTED);
  };
  return (
    <div>
      <p>{countText(classroom.students.length)}</p>
      <iframe
        class={styles["sheet"]}
        title={STR_FRAME}
        srcdoc={cardsDocument(classroom, true)}
        ref={[
          (element: HTMLIFrameElement) => {
            frame = element;
          },
          onCapture("load", load),
        ]}
      />
      <p class={styles["hint"]}>{STR_LINK_HINT}</p>
      <p class={styles["hint"]}>{STR_HINT}</p>
      <div class={styles["actions"]}>
        <CancelButton state={state} label={STR_CLOSE} />
        <button class={styles["button"]} type="button" disabled={!isReady.signal()} ref={onCapture("click", printCards)}>
          <Icon name="fa-light fa-print" />
          {STR_PRINT}
        </button>
      </div>
    </div>
  );
}
