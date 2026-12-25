// The messages of the chat: the greeting, the examples, each turn, the one being answered, and a problem (messages_signal and
// render_run of admin/src/images/meta/sections/ai_edit/dom.rs). Consumer: ai-edit.tsx, which makes them anew with each
// session, message and problem. Cases: ai-edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ImageAiRun, ImageAiSession, ImageAiVariation } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { cancelPending, cancelRun, refreshUrls, setCurrent, tryAgain } from "./actions";
import { ImageAiEditBubble } from "./image-ai-edit-bubble";
import { RunDetails } from "./run-details";
import { urlOf, type AiEditState, type Pending } from "./state";
import { costNote, thinkingLabel } from "./texts";

const STR_CANCEL = "Cancel";
const STR_TRY_AGAIN = "Try again";
const STR_GREETING = "Hi! Tell me one change at a time, and I'll make a new version of this copy for each one. The original image never changes.";
const STR_EXAMPLES: readonly string[] = [
  "Make it look like a watercolor painting",
  "Make the colors brighter",
  "Make it look like a cartoon",
  "Add a soft shadow underneath",
];
const STR_DONE = "Done.";
const STR_FAILED = "Something went wrong.";
const STR_CANCELLED = "Cancelled.";

const ACTION = "aiBoundary.workspaceBubbleAction";

export interface MessagesProps {
  /** All read once. */
  state: AiEditState;
  session: ImageAiSession | null;
  pending: Pending | null;
  notice: string | null;
}

function Reply(props: { state: AiEditState; session: ImageAiSession; run: ImageAiRun; isLast: boolean }): JSX.Element {
  const { state, session, run, isLast } = props;
  if (run.status === "Running") {
    // A run left by another tab or a closed one.
    const cancel = (): void => {
      const running = state.session.get()?.runs.findLast(({ status }) => status === "Running");
      if (running !== undefined) void cancelRun(state, running.id);
    };
    return (
      <ImageAiEditBubble
        kind="assistant"
        busy
        text={thinkingLabel(run.status_text)}
        actions={<ButtonRect kind="text" color="blue" testId={ACTION} host={{ "data-slot": "actions", ref: onCapture("click", cancel) }}>{STR_CANCEL}</ButtonRect>}
      />
    );
  }
  const made = run.result_variation_ids.map((id) => session.variations.find((each) => each.id === id)).filter((each): each is ImageAiVariation => each !== undefined);
  const results = (
    <For each={made}>
      {(variation) => {
        const url = routedMemo(() => urlOf(state, variation));
        return (
          <img
            data-slot="results"
            src={emitted(url)}
            title={variation.label}
            ref={[onCapture("click", () => void setCurrent(state, variation.id)), onCapture("error", () => void refreshUrls(state, variation.id))]}
          />
        );
      }}
    </For>
  );
  const lines = run.service_calls.length > 0 ? <RunDetails state={state} run={run} /> : undefined;
  if (run.status === "Done") return <ImageAiEditBubble kind="assistant" text={run.assistant_text ?? STR_DONE} results={results} lines={lines} />;
  if (run.status === "Cancelled") {
    return <ImageAiEditBubble kind="assistant" text={run.cost_micro_usd > 0 ? `${STR_CANCELLED} ${costNote(run)}` : STR_CANCELLED} results={results} lines={lines} />;
  }
  return (
    <ImageAiEditBubble
      kind="error"
      text={`${run.error ?? STR_FAILED}\n${costNote(run)}`}
      results={results}
      lines={lines}
      actions={
        <Show when={isLast}>
          <ButtonRect kind="text" color="blue" disabled={state.pending.signal() !== null} testId={ACTION} host={{ "data-slot": "actions", ref: onCapture("click", () => tryAgain(state, run)) }}>
            {STR_TRY_AGAIN}
          </ButtonRect>
        </Show>
      }
    />
  );
}

export function Messages(props: MessagesProps): JSX.Element {
  const { state, session, pending, notice } = props;
  // While this page waits for an answer, its running run is drawn from `pending`.
  const runs = (session?.runs ?? []).filter(({ status }) => pending === null || status !== "Running");
  return (
    <>
      <ImageAiEditBubble kind="assistant" text={STR_GREETING} />
      <Show when={session}>
        {(shown) => (
          <>
            <Show when={runs.length === 0 && pending === null}>
              <div data-slot="messages" style={{ display: "flex", "flex-wrap": "wrap", gap: "6px" }}>
                <For each={STR_EXAMPLES}>
                  {(example) => <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => state.text.set(example)) }}>{example}</ButtonRect>}
                </For>
              </div>
            </Show>
            <For each={runs}>
              {(run) => (
                <>
                  <ImageAiEditBubble kind="admin" text={run.message} />
                  <Reply state={state} session={shown()} run={run} isLast={run === runs.at(-1) && pending === null} />
                </>
              )}
            </For>
          </>
        )}
      </Show>
      <Show when={pending} keyed>
        {(waiting) => (
          <>
            <ImageAiEditBubble kind="admin" text={waiting.text} />
            <ImageAiEditBubble
              kind="assistant"
              busy
              text={thinkingLabel(waiting.statusText.signal())}
              actions={<ButtonRect kind="text" color="blue" testId={ACTION} host={{ "data-slot": "actions", ref: onCapture("click", () => cancelPending(state)) }}>{STR_CANCEL}</ButtonRect>}
            />
          </>
        )}
      </Show>
      <Show when={notice !== null}>
        <ImageAiEditBubble kind="error" text={notice ?? ""} />
      </Show>
    </>
  );
}
