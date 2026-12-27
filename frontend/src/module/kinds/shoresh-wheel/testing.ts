// What the tests of the games share: a game on the page, its buttons, and the sounds it played.
//
// Consumers: the games' tests. Cases: none of its own.
import { createComponent, flush } from "solid-js";
import { afterEach, beforeEach, vi } from "vitest";
import type { JigPlaySessionWheelItem, ShoreshWheelMode } from "../../../contract/index";
import { audioMixer } from "../../../lib/audio";
import { defaultShoreshWheelPlaySettings } from "../../../lib/module-body/shoresh-wheel";
import { createRandom } from "../../../lib/random";
import { get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import type { GameContent } from "./common/choices";
import type { GameEnv } from "./common/env";
import { GameView } from "./game/game";
import { createGame, type Game } from "./game/state";
import { standOn, type VerbPlace, type VerbWheel } from "./wheel/state";

/** "right", "wrong", or a letter's file. */
export const played: string[] = [];
/** Each time the points changed. */
export const points: number[] = [];
/** Each time the most points of an attempt were said. */
export const maxPoints: number[] = [];
/** The finished attempts. */
export const attempts: JigPlaySessionWheelItem[][] = [];

const nameOf = (url: string): string => (url.includes("positive") ? "right" : url.includes("negative") ? "wrong" : (url.split("alef-bet-wheel/")[1] ?? "other"));

/** Every turn and every sound ends at once. */
export function useGames(): void {
  beforeEach(() => {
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
}

export interface ShowOptions extends Partial<Omit<GameContent, "play_settings" | "mode">> {
  readonly settings?: Partial<GameContent["play_settings"]>;
  readonly env?: Partial<GameEnv>;
}

export function show(mode: ShoreshWheelMode, { settings, env, ...content }: ShowOptions = {}): Game {
  const all = { mode, roots: [], binyanim: [], tenses: [], ...content, play_settings: { ...defaultShoreshWheelPlaySettings(), ...settings } };
  const game = createGame(all, { isLive: () => true, random: createRandom(() => 0.5), onMaxPoints: (most) => maxPoints.push(most), onPoints: (sum) => points.push(sum), onAttempt: (items) => attempts.push([...items]), onDone: undefined, ...env });
  mount(() => createComponent(GameView, { game }));
  return game;
}

/** The student turned the wheel to it. */
export function turnTo(wheel: VerbWheel, place: VerbPlace): void {
  standOn(wheel, place);
  wheel.turning.ring.update((person) => person + 1);
  flush();
  press("Previous person");
}

const find = (name: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent).trim() === name);
export const has = (name: string): boolean => find(name) !== undefined;

export function press(name: string): void {
  const button = find(name);
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  flush();
}

export const text = (testId?: string): string => (testId === undefined ? document.body : get(`[data-testid="${testId}"]`, HTMLElement)).textContent;

export function key(name: string): void {
  get('[data-testid="wheel.wheel"]', HTMLElement).dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  flush();
}
