// The chat's card: the title and what is next, the messages, and the field to type or speak in
// (elements/src/entry/asset/ai-creator/chat.ts:18-327).
//
// Consumer: chat-view.tsx. Cases: chat.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show, untrack } from "solid-js";
import { rethrowIfCrash } from "../../../../lib/crash";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../../../lib/routed";
import { hostAttrs } from "../../../../ui/host";
import { Sparkle } from "../../../../ui/ai-creator/sparkle";
import vars from "../edit/assess-review/ai-creator.module.css";
import styles from "./chat.module.css";
import { canListen, canSpeak, listen, speak, stopSpeaking, type Listener } from "./speech";
import type { Entry } from "./state";

const STR_TITLE = "AI Creator";
const STR_CLOSE = "Build it myself";
const STR_PLACEHOLDER = "Type or say anything";
const STR_PLACEHOLDER_NO_MIC = "Type anything";
const STR_LISTENING = "Listening… speak now";
const STR_MIC_BLOCKED = "The microphone is blocked. Allow it in your browser's site settings, then try again.";
const STR_MIC_FAILED = "I couldn't hear you. Please try again, or type your message.";
const STR_READ_ALOUD = "🔈 Read aloud";
const STR_READING_ALOUD = "🔊 Reading aloud";
const STR_READ_ALOUD_TITLE = "Read replies aloud";
const STR_STOP_READING_TITLE = "Stop reading replies aloud";
const STR_SPEAK_TITLE = "Speak your message";
const STR_STOP_LISTENING_TITLE = "Stop listening";
const STR_ATTACH_TITLE = "Add a lesson or worksheet";
const STR_SEND_TITLE = "Send";
const STR_SEND_ICON = "➤";

/** The longest message (MAX_CHAT_MESSAGE_CHARS, shared/rust/src/domain/ai_creator.rs:33). */
const MAX_LENGTH = 2000;

export interface ChatProps {
  readonly subtitle: string;
  /** A turn is out: nothing is sent. */
  readonly pending: boolean;
  /** Shows the field to type or speak in. */
  readonly canType: boolean;
  /** The language to listen for: "en" or "he". */
  readonly language: string;
  /** What `children` show; its new texts of the AI are read aloud. */
  readonly entries: readonly Entry[];
  /** The button that leaves the chat cannot be used. */
  readonly closeDisabled: boolean;
  /** The text to begin with, read once: the chat goes on in another page while something is typed. */
  readonly draft?: string;
  readonly onDraft?: (text: string) => void;
  readonly onClose: () => void;
  readonly onSend: (text: string) => void;
  readonly onAttach: () => void;
  readonly children: JSX.Element;
}

/** The texts of the AI, which can be read aloud. */
function aiTexts(entries: readonly Entry[]): { readonly id: number; readonly text: string }[] {
  return entries.flatMap((entry) => (entry.kind === "Ai" && entry.text !== "" ? { id: entry.id, text: entry.text } : []));
}

export function Chat(props: ChatProps): JSX.Element {
  const speaking = createMutable(false);
  const [isListening, setListening] = createSignal(false);
  const [micError, setMicError] = createSignal("");
  let input: HTMLInputElement | undefined;
  let messages: HTMLDivElement | undefined;
  let listener: Listener | undefined;
  /** The messages that were read aloud or passed over: the ones with a lower id. */
  let nextUnread = 0;

  const stopListening = (): void => {
    listener?.abort();
    listener = undefined;
    setListening(false);
  };

  routedEffect(
    () => ({ entries: props.entries, pending: props.pending }),
    ({ entries }) => {
      requestAnimationFrame(() => {
        if (messages !== undefined) messages.scrollTop = messages.scrollHeight;
      });
      const unread = aiTexts(entries).filter(({ id }) => id >= nextUnread);
      nextUnread = (entries.at(-1)?.id ?? -1) + 1;
      if (speaking.get() && listener === undefined) unread.forEach(({ text }) => speak(text));
    },
  );
  routedOnCleanup(() => {
    listener?.abort();
    listener = undefined;
    stopSpeaking();
  });

  const toggleSpeaking = (): void => {
    const isOn = !speaking.get();
    speaking.set(isOn);
    if (!isOn) {
      stopSpeaking();
      return;
    }
    // It starts with the message that the teacher is looking at.
    const last = aiTexts(props.entries).at(-1);
    if (last !== undefined) speak(last.text);
  };

  const toggleListening = (field: HTMLInputElement): void => {
    if (listener !== undefined) {
      // What was heard stays in the field, to check and send.
      listener.stop();
      return;
    }
    // Or the microphone would hear the AI.
    stopSpeaking();
    setMicError("");
    const before = field.value.trim();
    try {
      const started = listen(props.language, {
        onText: (text) => {
          field.value = (before === "" ? text : `${before} ${text}`).slice(0, MAX_LENGTH);
          props.onDraft?.(field.value);
        },
        onEnd: (error) => {
          // A newer one may have started, or this one was dropped.
          if (listener !== started) return;
          listener = undefined;
          setListening(false);
          if (error === "not-allowed" || error === "service-not-allowed") setMicError(STR_MIC_BLOCKED);
          else if (error !== "") setMicError(STR_MIC_FAILED);
          field.focus();
        },
      });
      listener = started;
      setListening(true);
    } catch (error) {
      rethrowIfCrash(error);
      setMicError(STR_MIC_FAILED);
    }
  };

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const text = input?.value.trim() ?? "";
    if (input === undefined || text === "" || props.pending) return;
    stopListening();
    stopSpeaking();
    setMicError("");
    input.value = "";
    props.onDraft?.("");
    props.onSend(text);
  };

  const hasMicrophone = canListen();
  const placeholder = (): string => (isListening() ? STR_LISTENING : hasMicrophone ? STR_PLACEHOLDER : STR_PLACEHOLDER_NO_MIC);
  const root = hostAttrs("AiCreatorChat", styles["host"], () => ({ class: vars["vars"], "data-slot": "chat", "data-testid": "aiBoundary.chat" }));
  return (
    <span {...root}>
      <header class={styles["header"]}>
        <div class={styles["avatar"]}>
          <Sparkle />
        </div>
        <div class={styles["heading"]}>
          <h2 class={styles["title"]}>{STR_TITLE}</h2>
          <div class={styles["subtitle"]}>{props.subtitle}</div>
        </div>
        <Show when={canSpeak()}>
          <button
            type="button"
            class={[styles["speaker"], speaking.signal() ? styles["on"] : undefined]}
            aria-pressed={speaking.signal() ? "true" : "false"}
            title={speaking.signal() ? STR_STOP_READING_TITLE : STR_READ_ALOUD_TITLE}
            onClick={toggleSpeaking}
          >
            {speaking.signal() ? STR_READING_ALOUD : STR_READ_ALOUD}
          </button>
        </Show>
        <button
          type="button"
          data-testid="aiBoundary.close"
          class={styles["close"]}
          disabled={props.closeDisabled}
          onClick={() => props.onClose()}
        >
          {STR_CLOSE}
        </button>
      </header>
      <div data-shadow class={styles["messages"]} ref={(element) => (messages = element)}>
        {props.children}
      </div>
      <Show when={props.canType}>
        <form data-shadow class={styles["form"]} onSubmit={submit}>
          <div class={styles["field"]}>
            <input
              data-shadow
              data-testid="aiBoundary.input"
              class={styles["input"]}
              type="text"
              dir="auto"
              maxlength={MAX_LENGTH}
              placeholder={placeholder()}
              defaultValue={untrack(() => props.draft ?? "")}
              onInput={(event) => props.onDraft?.(event.currentTarget.value)}
              ref={(element) => (input = element)}
            />
            <Show when={hasMicrophone}>
              <button
                type="button"
                class={[styles["clip"], isListening() ? styles["listening"] : undefined]}
                aria-pressed={isListening() ? "true" : "false"}
                title={isListening() ? STR_STOP_LISTENING_TITLE : STR_SPEAK_TITLE}
                onClick={() => input !== undefined && toggleListening(input)}
              >
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"
                  />
                </svg>
              </button>
            </Show>
            <button type="button" class={styles["clip"]} title={STR_ATTACH_TITLE} onClick={() => props.onAttach()}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"
                />
              </svg>
            </button>
          </div>
          <button data-testid="aiBoundary.send" class={styles["send"]} type="submit" disabled={props.pending} title={STR_SEND_TITLE}>
            {STR_SEND_ICON}
          </button>
        </form>
      </Show>
      <Show when={micError() !== ""}>
        <div class={styles["micError"]} role="alert">
          {micError()}
        </div>
      </Show>
    </span>
  );
}
