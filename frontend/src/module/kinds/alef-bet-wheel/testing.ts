// What the tests of the games share: a game on the page, its buttons, and the sounds it played.
//
// Consumers: the games' tests. Cases: none of its own.
import { createComponent, flush } from "solid-js";
import { afterEach, beforeEach, vi } from "vitest";
import type { AlefBetWheelMode, JigPlaySessionWheelItem, WheelSound } from "../../../contract/index";
import { audioMixer } from "../../../lib/audio";
import { defaultAlefBetWheelPlaySettings } from "../../../lib/module-body/alef-bet-wheel";
import { createRandom } from "../../../lib/random";
import { get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import type { GameContent } from "./common/content";
import { standOn, type GameEnv, type WheelState } from "../../groups/wheel/alef-bet/wheel-state";
import { GameView } from "./game/game";
import { createGame, type Game } from "./game/state";

/** The files, as "folder/letter.mp3"; "right" and "wrong" for the JIG's own. */
export const played: string[] = [];
/** Each time the points changed. */
export const points: number[] = [];
/** Each time the most points of an attempt were said. */
export const maxPoints: number[] = [];
/** The finished attempts. */
export const attempts: JigPlaySessionWheelItem[][] = [];

const nameOf = (url: string): string => {
  const [, recording] = url.split("alef-bet-wheel/");
  if (recording !== undefined) return recording;
  if (url.includes("positive")) return "right";
  return url.includes("negative") ? "wrong" : "other";
};

/** Every turn and every sound ends at once. */
export function useGames(): void {
  beforeEach(() => {
    vi.useFakeTimers();
    stubBrowser();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    played.length = 0;
    points.length = 0;
    maxPoints.length = 0;
    attempts.length = 0;
    vi.spyOn(audioMixer, "playOnEnded").mockImplementation(({ url }, _isLoop, onEnded) => {
      played.push(nameOf(url));
      onEnded();
      return { id: [0, 0], pause: () => undefined, play: () => undefined, drop: () => undefined } as never;
    });
  });
  afterEach(() => {
    unmountAll();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
}

export interface ShowOptions extends Partial<Omit<GameContent, "play_settings" | "mode">> {
  readonly settings?: Partial<GameContent["play_settings"]>;
  readonly env?: Partial<GameEnv>;
}

export function show(mode: AlefBetWheelMode, { settings, env, ...content }: ShowOptions = {}): Game {
  const all = { mode, letters: [], vowels: [], sounds: [], words: [], ...content, play_settings: { ...defaultAlefBetWheelPlaySettings(), ...settings } };
  const game = createGame(all, { isLive: () => true, random: createRandom(() => 0.5), onMaxPoints: (most) => maxPoints.push(most), onPoints: (sum) => points.push(sum), onAttempt: (items) => attempts.push([...items]), onDone: undefined, ...env });
  mount(() => createComponent(GameView, { game }));
  return game;
}

/** The student turned the wheel to it. */
export function turnTo(wheel: WheelState, sound: WheelSound): void {
  standOn(wheel, sound);
  wheel.turning.ring.update((place) => place + 1);
  flush();
  press("Previous letter");
}

export const has = (name: string): boolean => find(name) !== undefined;
const find = (name: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent).trim() === name);

export function press(name: string): void {
  const button = find(name);
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  flush();
}

export function key(name: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
  get('[data-testid="wheel.wheel"]', HTMLElement).dispatchEvent(event);
  flush();
  return event;
}

export const text = (): string => document.body.textContent;
