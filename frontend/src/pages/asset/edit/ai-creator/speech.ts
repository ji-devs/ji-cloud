// Speaking and listening in the AI Creator's chat, with the browser's own speech services
// (elements/src/entry/asset/ai-creator/speech.ts). Nothing is recorded or kept by Jigzi: only the text ends up in the chat.
//
// Consumer: chat.tsx. Cases: speech.test.ts, chat.test.tsx.

const HEBREW = /[\u0590-\u05FF]/;

interface RecognitionResults {
  readonly results: ArrayLike<ArrayLike<{ readonly transcript: string }>>;
}

/** What the chat uses of the browser's SpeechRecognition, which TypeScript does not know under its prefixed name. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionResults) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

function isRecognitionClass(value: unknown): value is new () => Recognition {
  return typeof value === "function";
}

/** The browser's speech recognition, if it has one (Firefox does not). */
function recognitionClass(): (new () => Recognition) | undefined {
  const found: unknown = Reflect.get(window, "SpeechRecognition") || Reflect.get(window, "webkitSpeechRecognition");
  return isRecognitionClass(found) ? found : undefined;
}

export function canListen(): boolean {
  return recognitionClass() !== undefined;
}

export function canSpeak(): boolean {
  return "speechSynthesis" in window;
}

export interface Listener {
  /** Keeps what was heard. */
  stop(): void;
  /** Drops what is still coming. */
  abort(): void;
}

export interface ListenCallbacks {
  /** Everything heard so far. */
  readonly onText: (text: string) => void;
  /** Listening ended; `error` is the browser's error code, or empty. */
  readonly onEnd: (error: string) => void;
}

/** Listens until `stop` or `abort`. Throws when the browser does not start. */
export function listen(language: string, callbacks: ListenCallbacks): Listener {
  const Recognizer = recognitionClass();
  if (Recognizer === undefined) throw new TypeError("no speech recognition");
  const recognition = new Recognizer();
  recognition.lang = language === "he" ? "he-IL" : "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;
  let error = "";
  let isAborted = false;
  recognition.onresult = ({ results }) => {
    if (isAborted) return;
    const parts = Array.from(results, (result) => result[0]?.transcript.trim() ?? "");
    callbacks.onText(parts.filter((part) => part !== "").join(" "));
  };
  recognition.onerror = (event) => {
    if (event.error !== "aborted") error = event.error;
  };
  recognition.onend = () => callbacks.onEnd(error);
  recognition.start();
  return {
    stop: () => recognition.stop(),
    abort: () => {
      isAborted = true;
      recognition.abort();
    },
  };
}

/** The text as it should be read: without the marks of bold text and without pictures. */
export function spokenText(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/[\u2600-\u27BF]|[\uD83C-\uD83E][\uDC00-\uDFFF]|\uFE0F/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reads a text aloud, after anything that is already being read. */
export function speak(text: string): void {
  // Sentence by sentence: Chrome cuts long utterances off.
  for (const part of spokenText(text).match(/[^.!?]+[.!?]*/g) ?? []) {
    const sentence = part.trim();
    if (sentence === "") continue;
    const isHebrew = HEBREW.test(sentence);
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = isHebrew ? "he-IL" : "en-US";
    const voice = speechSynthesis.getVoices().find(({ lang }) => lang.replace("_", "-").startsWith(utterance.lang.slice(0, 2)));
    if (voice !== undefined && isHebrew) utterance.voice = voice;
    speechSynthesis.speak(utterance);
  }
}

export function stopSpeaking(): void {
  if (canSpeak()) speechSynthesis.cancel();
}
