// What the tests of the player share: an activity with small artifacts, and recordings that end when the test says so.
//
// Consumers: ./game/state.test.ts, ./player.test.tsx.
import { vi } from "vitest";
import type { DigSiteArtifact, DigSiteContent } from "../../../../contract/index";
import { audioMixer, type PlayOutcome } from "../../../../lib/audio";
import { digSiteBody } from "../body";
import type { Round, Square } from "./game/state";

export const RECORDING = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

export function artifact(name: string, change: Partial<DigSiteArtifact> = {}): DigSiteArtifact {
  return { id: crypto.randomUUID(), name, info: `About the ${name}`, model: "lamp", image: null, audio: null, ...change };
}

/** Three artifacts, two of them hidden in four squares. */
export function contentOf(change: Partial<DigSiteContent> = {}): DigSiteContent {
  const { content } = digSiteBody.newWithModeAndTheme(null, "Blank");
  if (content === null) throw new Error("no content");
  const artifacts = [artifact("lamp"), artifact("coin"), artifact("seal")];
  return { ...content, artifacts, play_settings: { grid_size: 2, artifacts_per_round: 2, listen_to_end: true, show_text: true }, ...change };
}

export interface Recordings {
  /** How many of them started. */
  readonly started: () => number;
  /** The last one that started ends, after its ten seconds or sooner. */
  readonly end: (seconds?: number) => Promise<void>;
  /** The last one that started does not load. */
  readonly fail: () => void;
}

const LENGTH = 10;

/** For tests with fake timers. Of silent ones, the browser says neither the length nor that they do not load. */
export function fakeRecordings({ isSilent = false } = {}): Recordings {
  let finish: (outcome: PlayOutcome) => void = () => undefined;
  const probes: HTMLAudioElement[] = [];
  const create = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
    const element = create(tag);
    if (element instanceof HTMLAudioElement) {
      // As in a browser; the tests' one has no `error`.
      Object.defineProperty(element, "error", { value: null });
      Object.defineProperty(element, "duration", { value: isSilent ? NaN : LENGTH });
      Object.defineProperty(element, "src", { set: () => void (isSilent || element.dispatchEvent(new Event("loadedmetadata"))) });
      probes.push(element);
    }
    return element;
  });
  const play = vi.spyOn(audioMixer, "playUntilEnded").mockImplementation(() => {
    const ended = new Promise<PlayOutcome>((resolve) => {
      finish = resolve;
    });
    return { handle: { id: "", play: vi.fn(), pause: vi.fn(), drop: () => finish("dropped") }, ended };
  });
  return {
    started: () => play.mock.calls.length,
    async end(seconds = LENGTH) {
      vi.setSystemTime(Date.now() + seconds * 1000);
      finish("ended");
      await Promise.resolve();
      await Promise.resolve();
    },
    fail: () => void probes.at(-1)?.dispatchEvent(new Event("error")),
  };
}

export const squareWith = ({ squares }: Round, isWanted: (square: Square) => boolean): Square => {
  const square = squares.find(isWanted);
  if (square === undefined) throw new Error("no such square");
  return square;
};
export const isHiding = ({ find, look }: Square): boolean => find !== undefined && look.get().state === "soil";
export const isBare = ({ find, look }: Square): boolean => find === undefined && look.get().state === "soil";
