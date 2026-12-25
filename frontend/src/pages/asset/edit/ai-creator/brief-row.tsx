// One row of the brief: its label, its value with where that came from, and its editor when it is open
// (elements/src/entry/asset/ai-creator/brief.ts:301-331, renderRow). Consumer: brief-panel.tsx.
// Cases: brief-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { BriefRow as Row } from "./brief-rows";
import styles from "./brief-panel.module.css";
import { RowEditor } from "./row-editor";

const STR_OPTIONAL = "OPTIONAL";
const STR_REQUIRED = "REQUIRED";
const STR_STILL_MISSING = "Still missing";
const STR_NO_VALUE = "Optional";

export interface BriefRowProps {
  readonly row: Row;
  readonly isOpen: boolean;
  /** Nothing can be saved: a turn is out, or a build is starting. */
  readonly isBusy: boolean;
  readonly onOpen: () => void;
  readonly onCancel: () => void;
  readonly onSave: (values: readonly string[]) => void;
}

/** A button until it is open; the focus goes to its editor, and back to it when that closes. */
export function BriefRow(props: BriefRowProps): JSX.Element {
  let root: HTMLElement | undefined;
  const isMissing = () => props.row.value === "";
  const isEditable = () => props.row.editor !== "none";
  const isButton = () => isEditable() && !props.isOpen;
  return (
    <div
      ref={(element) => (root = element)}
      data-testid="aiBoundary.briefRow"
      class={[styles["row"], isMissing() && props.row.required ? styles["missing"] : undefined, isEditable() ? undefined : styles["static"]]}
      role={isButton() ? "button" : undefined}
      tabindex={isEditable() ? (props.isOpen ? -1 : 0) : undefined}
      onClick={() => {
        if (isButton()) props.onOpen();
      }}
      onKeyDown={(event) => {
        if (!isButton() || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        props.onOpen();
      }}
    >
      <div class={styles["top"]}>
        <span>{props.row.label}</span>
        <Show when={!props.row.required || isMissing()}>
          <span class={props.row.required ? styles["required"] : undefined}>{props.row.required ? STR_REQUIRED : STR_OPTIONAL}</span>
        </Show>
      </div>
      <div class={styles["value"]}>
        <Show
          when={isMissing()}
          fallback={
            <>
              <span dir="auto">{props.row.value}</span>
              <Show when={props.row.tag}>{(tag) => <span class={styles["tag"]}>{tag()}</span>}</Show>
            </>
          }
        >
          <span class={props.row.required ? styles["emptyRequired"] : styles["emptyOptional"]}>{props.row.required ? STR_STILL_MISSING : STR_NO_VALUE}</span>
        </Show>
      </div>
      <Show when={props.isOpen}>
        <RowEditor
          row={props.row}
          isBusy={props.isBusy}
          onCancel={() => {
            props.onCancel();
            root?.focus();
          }}
          onSave={(values) => {
            props.onSave(values);
            root?.focus();
          }}
        />
      </Show>
    </div>
  );
}
