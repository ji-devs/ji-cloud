// A colored note: purple for suggestions, yellow for words that do not fit, red for problems, blue for information.
//
// Owns: wp-note in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-note.module.css";

const STR_CLOSE = "Close";
const STR_NEW_LIST = "New list";
const STR_ADD_MORE = "Add 4 more";

export interface WpNoteProps {
  readonly color: "purple" | "yellow" | "red" | "blue";
  readonly heading?: string;
  readonly loading?: boolean;
  /** The text; a bold part is a <strong data-slot="strong">. */
  readonly children: JSX.Element;
  /** Defined: a close button. */
  readonly onClose?: (() => void) | undefined;
  /** Defined: the buttons "New list" and "Add 4 more". */
  readonly suggestions?: { readonly isFull: boolean; readonly onNewList: () => void; readonly onAddMore: () => void } | undefined;
  readonly host?: HostProps;
}

export function WpNote(props: WpNoteProps): JSX.Element {
  const root = hostAttrs("WpNote", styles["host"], () => props.host);
  return (
    <span {...root} data-color={props.color}>
      <Show when={(props.heading ?? "") !== ""}>
        <span class={styles["heading"]}>{props.heading}</span>
      </Show>
      <span class={[styles["text"], { [styles["shimmer"] ?? ""]: props.loading === true }]} role="status">
        {props.children}
      </span>
      <Show when={props.onClose !== undefined}>
        <button type="button" form="" class={styles["close"]} aria-label={STR_CLOSE} onClick={() => props.onClose?.()}>
          <Icon name="close" size={14} />
        </button>
      </Show>
      <Show when={props.suggestions}>
        {(suggestions) => (
          <div class={styles["buttons"]}>
            <button type="button" form="" class={[styles["button"], styles["primary"]]} onClick={() => suggestions().onNewList()}>
              <Icon name="refresh" size={14} />
              {STR_NEW_LIST}
            </button>
            <button type="button" form="" class={styles["button"]} disabled={suggestions().isFull} onClick={() => suggestions().onAddMore()}>
              <Icon name="sparkle" size={14} />
              {STR_ADD_MORE}
            </button>
          </div>
        )}
      </Show>
    </span>
  );
}
