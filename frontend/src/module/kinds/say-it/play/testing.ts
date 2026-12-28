// What the tests of the player share: an activity with three words, and a microphone, a speech service and recordings that
// do what the test says.
//
// Consumers: ./game/state.test.ts, ./player.test.tsx.
import { vi } from "vitest";
import type { SayItContent, SayItItem } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { audioMixer, type PlayOutcome } from "../../../../lib/audio";
import type { AudioRecorder } from "../../../systems/audio-input/recorder";
import { sayItBody } from "../body";

export const RECORDING = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

export const itemOf = (text: string, change: Partial<SayItItem> = {}): SayItItem => ({ id: `id of ${text}`, text, transliteration: "", audio: null, ...change });

export function contentOf(change: Partial<SayItContent> = {}): SayItContent {
  const { content } = sayItBody.newWithModeAndTheme(null, "Blank");
  if (content === null) throw new Error("no content");
  return { ...content, items: [itemOf("שלום", { transliteration: "Shalom", audio: RECORDING }), itemOf("good morning"), itemOf("תודה")], ...change };
}

export const recorder = {
  start: vi.fn<AudioRecorder["start"]>(),
  stop: vi.fn<AudioRecorder["stop"]>(),
  loudness: vi.fn<AudioRecorder["loudness"]>(),
  close: vi.fn<AudioRecorder["close"]>(),
};

/** What the service hears next; undefined: it can't be reached. */
export const hears = vi.fn<(language: string) => string | undefined>();

export interface Sounds {
  /** The ids of the recordings that were started, in order. */
  readonly started: string[];
  /** The last one that started ends. */
  readonly end: () => Promise<void>;
}

/** For tests with fake timers, which mock the recorder with {@link recorder}. */
export function fakeWorld(): Sounds {
  recorder.start.mockResolvedValue();
  recorder.stop.mockImplementation(() => Promise.resolve(new File(["my voice"], "me.mp3", { type: "audio/mpeg" })));
  recorder.loudness.mockReturnValue(0.5);
  vi.spyOn(api, "uploadFileWithAuthAbortable").mockImplementation((async (_name: string, _path: unknown, _file: File, query: { language: string }, signal: AbortSignal) => {
    const heard = hears(query.language);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (signal.aborted) return "Aborted";
    return heard === undefined ? { result: { ok: false, error: {} }, status: 502 } : { result: { ok: true, value: { heard } }, status: 200 };
  }) as never);
  const started: string[] = [];
  let finish: (outcome: PlayOutcome) => void = () => undefined;
  vi.spyOn(audioMixer, "playUntilEnded").mockImplementation((path) => {
    started.push(path.url);
    const ended = new Promise<PlayOutcome>((resolve) => {
      finish = resolve;
    });
    return { handle: { id: "", play: vi.fn(), pause: vi.fn(), drop: () => finish("dropped") }, ended };
  });
  return {
    started,
    async end() {
      finish("ended");
      await vi.advanceTimersByTimeAsync(0);
    },
  };
}
