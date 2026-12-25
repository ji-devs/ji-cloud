// The chat beside the picture: what the copy cost so far, the messages, and the field for the next one (render_chat of
// admin/src/images/meta/sections/ai_edit/dom.rs, the element of the same name in ai-edit-parts.ts). Consumer: ai-edit.tsx.
// Cases: ai-edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { unwrapSome } from "../../../../../../lib/crash";
import { onCapture } from "../../../../../../lib/listen";
import { routedEffect } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../../ui/host";
import { sendCurrent } from "./actions";
import styles from "./image-ai-edit-chat.module.css";
import { Messages } from "./messages";
import { currentOf, type AiEditState } from "./state";
import { formatUsd } from "./texts";

const STR_TITLE = "Image assistant";
const STR_SEND = "Send";
const STR_PLACEHOLDER = 'Describe one change, e.g. "make the eye green"';
const strSpend = (micro: number): string => `This session: ${formatUsd(micro)}`;
const strBuildsOn = (label: string): string => `Your next change builds on ${label}`;

export function ImageAiEditChat(props: { state: AiEditState }): JSX.Element {
  const root = hostAttrs("ImageAiEditChat", styles["host"], () => ({ "data-slot": "chat" }));
  const { state } = props;
  let messages: HTMLElement | undefined;
  let textarea: HTMLTextAreaElement | undefined;
  const spend = (): string => {
    const session = state.session.signal();
    return session === null ? "" : strSpend(session.spend_micro_usd);
  };
  // To the end with each new session or message, also when the admin had scrolled up. Legacy behavior: when the cost in the
  // header changes with it, the end is measured while the new bubbles are still empty, so a long chat opens at its first
  // message (ai-edit-parts.ts:206-211, ai_edit/dom.rs:506-512, PB-Q-admin-media-61).
  let shownSpend = "";
  routedEffect(
    () => ({ key: state.scrollKey.signal(), cost: spend() }),
    ({ cost }) => {
      if (messages === undefined) return;
      const unmeasured = unwrapSome(styles["unmeasured"]);
      messages.classList.toggle(unmeasured, cost !== shownSpend);
      shownSpend = cost;
      messages.scrollTop = messages.scrollHeight;
      messages.classList.remove(unmeasured);
    },
  );
  routedEffect(
    () => ({ text: state.text.signal() }),
    ({ text }) => { if (textarea !== undefined) textarea.value = text; },
  );
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    if (state.pending.get() === null) sendCurrent(state);
  };
  const attach = (element: HTMLTextAreaElement): void => {
    textarea = element;
    onCapture("input", () => state.text.setNeq(element.value))(element);
    onCapture("keydown", onKeyDown, { passive: false })(element);
  };
  const buildsOn = (): string => {
    const current = currentOf(state.session.signal());
    return current === undefined ? "" : strBuildsOn(current.label);
  };
  // A new object each time: the messages are made anew also when only one of the three was set again.
  const shown = (): { session: ReturnType<typeof state.session.get>; pending: ReturnType<typeof state.pending.get>; notice: string | null } => ({
    session: state.session.signal(),
    pending: state.pending.signal(),
    notice: state.notice.signal(),
  });
  return (
    <span {...root}>
      <header role="banner" class={styles["header"]}>
        <span class={styles["title"]}>{STR_TITLE}</span>
        <span class={styles["spend"]}>{spend()}</span>
      </header>
      <div ref={(element) => { messages = element; }} class={styles["messages"]}>
        <Show when={shown()} keyed>
          {({ session, pending, notice }) => <Messages state={state} session={session} pending={pending} notice={notice} />}
        </Show>
      </div>
      <div class={styles["composer"]}>
        <div class={styles["chips"]}>
          <span class={styles["chip"]} data-slot="chips">{buildsOn()}</span>
        </div>
        <div class={styles["input"]}>
          <textarea ref={attach} class={styles["textarea"]} data-slot="input" data-testid="aiBoundary.workspaceInput" placeholder={STR_PLACEHOLDER} rows={2} />
          <ButtonRect
            color="blue"
            disabled={state.pending.signal() !== null || state.text.signal().trim() === ""}
            testId="aiBoundary.workspaceSend"
            host={{ "data-slot": "send", ref: onCapture("click", () => sendCurrent(state)) }}
          >
            {STR_SEND}
          </ButtonRect>
        </div>
      </div>
    </span>
  );
}
