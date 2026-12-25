// One item of the chat (render_entry, frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:130-163).
// Consumer: chat-view.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedMemo } from "../../../../lib/routed";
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
        <Message sender="ai" text={entry.text}>
          <EntryWidget state={state} id={entry.id} widget={entry.widget} />
        </Message>
      );
  }
}

/** Only the last message of the AI has its widget. The plan stays. */
// Legacy behavior: every plan is drawn again from the brief of the moment when the AI says something
// (ai_creator/dom.rs:155-159,287-311, PB-Q-ai-creator-04).
function EntryWidget(props: { readonly state: AiCreatorState; readonly id: number; readonly widget: WidgetOf | undefined }): JSX.Element {
  const { state, id, widget } = props;
  // A new object with every message, which draws the widget again.
  const shown = routedMemo(() => {
    const isLast = state.active.signal() === id;
    return widget !== undefined && (isLast || widget.kind === "Plan") ? { widget } : undefined;
  });
  return (
    <Show when={emitted(shown)} keyed>
      {(current) => <Widget state={state} widget={current.widget} />}
    </Show>
  );
}
