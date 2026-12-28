import { afterEach, expect, it, vi } from "vitest";
import { canListen, listen, speak, spokenText } from "./speech";

afterEach(() => vi.unstubAllGlobals());

class Utterance {
  lang = "";
  voice: object | null = null;
  constructor(readonly text: string) {}
}

it("reads sentence by sentence, without marks and pictures, Hebrew in a Hebrew voice", () => {
  const spoken: Utterance[] = [];
  const hebrew = { lang: "he_IL" };
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  vi.stubGlobal("speechSynthesis", { getVoices: () => [{ lang: "en-US" }, hebrew], speak: (utterance: Utterance) => spoken.push(utterance) });
  expect(spokenText("**Great**  choice ✦ 📅")).toBe("Great choice");
  speak("**Great** choice. שלום! ");
  expect(spoken.map(({ text, lang, voice }) => [text, lang, voice])).toEqual([["Great choice.", "en-US", null], ["שלום!", "he-IL", hebrew]]);
});

it("listens in the language of the brief, joins what it hears, and drops what comes after an abort", () => {
  const made: Recognition[] = [];
  class Recognition {
    lang = "";
    onresult: ((event: object) => void) | null = null;
    onerror: ((event: object) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn();
    abort = vi.fn();
    constructor() {
      made.push(this);
    }
  }
  expect(canListen()).toBe(false);
  vi.stubGlobal("webkitSpeechRecognition", Recognition);
  expect(canListen()).toBe(true);
  const heard: string[] = [];
  const ended: string[] = [];
  const listener = listen("he", { onText: (text) => heard.push(text), onEnd: (error) => ended.push(error) });
  const [recognition] = made;
  expect(recognition?.lang).toBe("he-IL");
  const results = [[{ transcript: " one" }], [{ transcript: "" }], [{ transcript: "two " }]];
  recognition?.onresult?.({ results });
  listener.abort();
  recognition?.onresult?.({ results });
  recognition?.onerror?.({ error: "aborted" });
  recognition?.onend?.();
  expect([heard, ended]).toEqual([["one two"], [""]]);
});
