// One item of the chat (render_entry, frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:130-163).
// Consumer: chat-view.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedMemo } from "../../../../lib/routed";
import styles from "./chat-entry.module.css";
import { Divider } from "./divider";
import { FileChip } from "./file-chip";
import { Message } from "./message";
import type { AiCreatorState, Entry, Widget as WidgetOf } from "./state";
import { Widget } from "./widget";

export interface ChatEntryProps {
  /** Both read once. */
  readonly state: AiCreatorState;
  readonly entry: Entry;
}

export function ChatEntry(props: ChatEntryProps): JSX.Element {
  const { state, entry } = props;
  switch (entry.kind) {
    case "Divider":
      return <Divider label={entry.label} />;
    case "User":
      return (
        <Message sender="user" text={entry.text}>
          <Show when={entry.file}>{(file) => <FileChip file={file()} />}</Show>
        </Message>
      );
    case "Ai":
      return (
        // Without a text it is there for its widget only.
        <Show when={entry.text !== "" || state.active.signal() === entry.id}>
          <Message sender="ai" text={entry.text}>
            <EntryWidget state={state} id={entry.id} widget={entry.widget} />
          </Message>
        </Show>
      );
  }
}

/**
 * Only the last message of the AI has its widget; the plan stays. While a turn is out nothing in it can be used but the list of
 * the sources.
 */
function EntryWidget(props: { readonly state: AiCreatorState; readonly id: number; readonly widget: WidgetOf | undefined }): JSX.Element {
  const { state, id, widget } = props;
  const shown = routedMemo<WidgetOf | undefined>(() => (state.active.signal() === id || widget?.kind === "Plan" ? widget : undefined));
  const isInert = () => state.pending.signal() && widget?.kind !== "Upload";
  return (
    <Show when={emitted(shown)} keyed>
      {(current) => (
        <div class={styles["widget"]} inert={isInert()}>
          <Widget state={state} widget={current} />
        </div>
      )}
    </Show>
  );
}
