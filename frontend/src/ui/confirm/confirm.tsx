// Asks a yes or no question in a modal dialog and gives the answer.
//
// Owns: components/src/confirm/mod.rs. Consumers: the user settings and subscription pages, the admin and community
// pages. Cases: confirm.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { unwrapSome } from "../../lib/crash";
import { openDialog } from "../../lib/dialog";
import { onCapture } from "../../lib/listen";
import { routedOnSettled } from "../../lib/routed";
import { ButtonRect, type ButtonRectColor } from "../button-rect/button-rect";
import { FaButton } from "../fa-button/fa-button";
import { PopupBody } from "../popup-body/popup-body";
import styles from "./confirm.module.css";

export interface ConfirmOptions {
  /** Default "Warning". */
  title?: string;
  /** Default "Are you sure?". */
  message?: string;
  /** Default "Yes". */
  confirmText?: string;
  /** Default "Cancel". */
  cancelText?: string;
  /** Default "red", for what cannot be undone. */
  confirmColor?: ButtonRectColor;
}

const STR_TITLE = "Warning";
const STR_MESSAGE = "Are you sure?";
const STR_CONFIRM = "Yes";
const STR_CANCEL = "Cancel";

/**
 * Shows the question in #root; resolves with true for the confirm button, false for cancel, the X, Escape and a click beside
 * the window.
 */
export function confirm(options: ConfirmOptions = {}): Promise<boolean> {
  const root = unwrapSome(document.getElementById("root"));
  return new Promise((resolve) => {
    const container = document.createElement("div");
    root.appendChild(container);
    let dispose: (() => void) | undefined;
    const answer = (value: boolean) => {
      resolve(value);
      dispose?.();
      container.remove();
    };
    dispose = render(() => <ConfirmDialog options={options} onAnswer={answer} />, container);
  });
}

function ConfirmDialog(props: { options: ConfirmOptions; onAnswer: (value: boolean) => void }): JSX.Element {
  let dialog: HTMLDialogElement | undefined;
  routedOnSettled(() => {
    if (dialog !== undefined) openDialog(dialog, "showModal");
  });
  return (
    <dialog
      ref={[
        (element) => (dialog = element),
        onCapture("cancel", () => props.onAnswer(false)),
        onCapture("click", (event) => {
          if (event.target === dialog) props.onAnswer(false);
        }),
      ]}
      class={styles["dialog"]}
    >
      <PopupBody
        host={{ class: styles["popup"] }}
        close={<FaButton icon="fa-regular fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => props.onAnswer(false)) }} />}
        heading={<h3 data-slot="heading">{props.options.title ?? STR_TITLE}</h3>}
        body={
          <div data-slot="body" class={styles["body"]}>
            <p class={styles["message"]}>{props.options.message ?? STR_MESSAGE}</p>
            <ButtonRect size="regular" color="blue" kind="outline" host={{ ref: onCapture("click", () => props.onAnswer(false)) }}>
              {props.options.cancelText ?? STR_CANCEL}
            </ButtonRect>
            <ButtonRect size="regular" color={props.options.confirmColor ?? "red"} kind="filled" host={{ ref: onCapture("click", () => props.onAnswer(true)) }}>
              {props.options.confirmText ?? STR_CONFIRM}
            </ButtonRect>
          </div>
        }
      />
    </dialog>
  );
}
