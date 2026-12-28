// The order of the sounds, with recordings that end when the test says so.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioPath } from "../../../../lib/audio";
import { createSoundPlayer } from "./sound-player";

const log: string[] = [];
let end: () => void = () => undefined;
const path = (url: string): AudioPath => ({ url }) as AudioPath;

beforeEach(() => {
  log.length = 0;
  vi.spyOn(audioMixer, "playOnEnded").mockImplementation(({ url }, _isLoop, onEnded) => {
    log.push(url);
    end = onEnded;
    return { drop: () => log.push(`drop ${url}`) } as never;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("playAfter lets what plays now end, once", () => {
  const player = createSoundPlayer();
  player.playInTurn([path("a")]);
  player.playAfter([undefined, path("b"), path("c")]);
  expect(log).toEqual(["a"]);
  end();
  end();
  end();
  expect(log.filter((line) => !line.startsWith("drop"))).toEqual(["a", "b", "c"]);
  // Nothing plays any more: it starts at once.
  player.playAfter([path("d")]);
  expect(log.at(-1)).toBe("d");
});

it("playInTurn takes the place of what plays and of what waits", () => {
  const player = createSoundPlayer();
  player.playInTurn([path("a"), path("b")]);
  player.playInTurn([path("c")]);
  end();
  expect(log).toEqual(["a", "drop a", "c", "drop c"]);
});
