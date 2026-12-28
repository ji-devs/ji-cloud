// The card of the chat by itself: the field, speaking and listening.
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, mount, unmountAll } from "../../../../ui/overlay/testing";
import { Chat } from "./chat";
import type { ListenCallbacks } from "./speech";
import type { Entry } from "./state";

const speech = vi.hoisted(() => ({ log: new Array<string>(), callbacks: new Array<unknown>(), canListen: true }));
vi.mock("./speech", () => ({
  canListen: () => speech.canListen,
  canSpeak: () => true,
  speak: (text: string) => speech.log.push(`speak ${text}`),
  stopSpeaking: () => speech.log.push("silence"),
  listen: (language: string, callbacks: ListenCallbacks) => {
    speech.log.push(`listen ${language}`);
    speech.callbacks.push(callbacks);
    listening = callbacks;
    return { stop: () => speech.log.push("stop"), abort: () => speech.log.push("abort") };
  },
}));

let listening: ListenCallbacks | undefined;
const sent: string[] = [];
const [entries, setEntries] = createSignal<readonly Entry[]>([]);

const ai = (id: number, text: string): Entry => ({ id, kind: "Ai", text, widget: undefined });
const field = (): HTMLInputElement => get("input", HTMLInputElement);
const button = (title: string): HTMLButtonElement => get(`button[title="${title}"]`, HTMLButtonElement);

beforeEach(() => {
  speech.log.length = 0;
  speech.canListen = true;
  sent.length = 0;
  setEntries([ai(0, "Hi!")]);
  flush();
});
afterEach(unmountAll);

function show(): () => void {
  return mount(() => (
    <Chat subtitle="Next" pending={false} canType language="he" entries={entries()} onSend={(text) => sent.push(text)} onAttach={() => undefined}>
      {null}
    </Chat>
  )).dispose;
}

it("sends the trimmed text and empties the field; an empty one is not sent", () => {
  show();
  expect(field().maxLength).toBe(2000);
  field().value = "  ";
  field().form?.requestSubmit();
  field().value = " Purim ";
  field().form?.requestSubmit();
  expect([sent, field().value]).toEqual([["Purim"], ""]);
});

it("reads aloud from the message in view, then each new one, until it is turned off", () => {
  const dispose = show();
  click(button("Read replies aloud"));
  setEntries([ai(0, "Hi!"), ai(1, "Next."), ai(2, "")]);
  flush();
  expect(speech.log).toEqual(["speak Hi!", "speak Next."]);
  click(button("Stop reading replies aloud"));
  setEntries([ai(0, "Hi!"), ai(1, "Next."), ai(2, ""), ai(3, "More.")]);
  flush();
  expect(speech.log.slice(2)).toEqual(["silence"]);
  dispose();
  expect(speech.log.slice(3)).toEqual(["silence"]);
});

it("what is heard follows what was typed, and stays to be checked", () => {
  show();
  field().value = "about ";
  click(button("Speak your message"));
  expect(speech.log).toEqual(["silence", "listen he"]);
  expect(field().placeholder).toBe("Listening… speak now");
  listening?.onText("Purim");
  click(button("Stop listening"));
  listening?.onEnd("");
  flush();
  expect([field().value, document.activeElement, sent]).toEqual(["about Purim", field(), []]);
  expect(field().placeholder).toBe("Type or say anything");
});

it.each([
  ["not-allowed", "The microphone is blocked. Allow it in your browser's site settings, then try again."],
  ["no-speech", "I couldn't hear you. Please try again, or type your message."],
])("says why it does not hear: %s", (error, text) => {
  show();
  click(button("Speak your message"));
  listening?.onEnd(error);
  flush();
  expect(get('[role="alert"]', HTMLElement).textContent).toBe(text);
});

it("without speech recognition there is no microphone", () => {
  speech.canListen = false;
  show();
  expect(document.querySelector('button[title="Speak your message"]')).toBeNull();
  expect(field().placeholder).toBe("Type anything");
});
