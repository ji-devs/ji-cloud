// What the two dialogs of the languages share: the card over the page, its title, and closing by ✕ or Escape.
//
// Owns: the dialog part of tracing-add-language and tracing-manage-languages of elements/src/module/tracing/edit/dialogs.ts.
// Consumers: tracing-add-language.tsx, tracing-manage-languages.tsx. Cases: overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { onWindow } from "../../../../../../lib/listen";
import styles from "./dialog.module.css";

const STR_CLOSE = "Close";

export interface LanguageDialogProps {
  readonly title: string;
  readonly onClose: () => void;
  /** The ✕. */
  readonly closeRef?: (element: HTMLButtonElement) => void;
  readonly children: JSX.Element;
}

export function LanguageDialog(props: LanguageDialogProps): JSX.Element {
  const titleId = createUniqueId();
  onWindow("keydown", (event) => {
    if (event.key === "Escape") props.onClose();
  });
  return (
    <div class={styles["dialog"]} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div class={styles["head"]}>
        <h2 id={titleId} class={styles["title"]}>
          {props.title}
        </h2>
        <button ref={(element) => props.closeRef?.(element)} class={styles["close"]} aria-label={STR_CLOSE} onClick={() => props.onClose()}>
          ✕
        </button>
      </div>
      {props.children}
    </div>
  );
}
