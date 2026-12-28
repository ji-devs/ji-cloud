// The chat of the AI Creator and the brief beside it (frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs): a chat
// that collects the brief of an Assess & Review JIG, and the button that has its questions written. The brief and the
// field to type in open when that kind is chosen: the others need neither.
//
// Consumer: ../edit/ai-panel/ai-panel.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { routedOnCleanup, routedOnSettled } from "../../../../lib/routed";
import { BriefPanel } from "./brief-panel";
import { Chat } from "./chat";
import { ChatEntry } from "./chat-entry";
import { subtitle } from "./lines";
import { Message } from "./message";
import { pushAi, type AiCreatorState } from "./state";
import { send, startChat } from "./turns";

export interface ChatViewProps {
  /** Read once. */
  readonly state: AiCreatorState;
  /** "Build it myself" */
  readonly onClose: () => void;
}

export function ChatView(props: ChatViewProps): JSX.Element {
  const { state } = props;
  routedOnSettled(() => {
    state.isShown = true;
    startChat(state);
  });
  routedOnCleanup(() => {
    state.isShown = false;
  });
  // The first answer makes the JIG: leaving meanwhile would leave an empty one behind.
  const isLeavingOff = () => state.building.signal() || (state.pending.signal() && state.jigId === null);
  const hasType = () => state.brief.signal().jig_type !== null;
  // The type can be chosen before an answer has moved the step on.
  const step = () => (state.step.signal() === "Type" && hasType() ? "Start" : state.step.signal());
  return (
    <>
      <Chat
        subtitle={subtitle(step(), state.missing.signal().length)}
        pending={state.pending.signal()}
        canType={hasType()}
        closeDisabled={isLeavingOff()}
        draft={state.draft}
        onDraft={(text) => (state.draft = text)}
        language={state.brief.signal().language}
        entries={state.entries.signal()}
        onClose={() => props.onClose()}
        onSend={(text) => send(state, text, { typed: true, show: true })}
        // The paperclip opens the upload card.
        onAttach={() => pushAi(state, "", { kind: "Upload" })}
      >
        <For each={state.entries.signal()}>{(entry) => <ChatEntry state={state} entry={entry} />}</For>
        <Show when={state.pending.signal()}>
          <Message sender="ai" typing />
        </Show>
      </Chat>
      <Show when={hasType()}>
        <BriefPanel state={state} />
      </Show>
    </>
  );
}
