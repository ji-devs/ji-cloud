import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { soundNow } from "../../../groups/wheel/alef-bet/wheel-state";
import { attempts, has, key, maxPoints, played, points, press, show, text, useGames } from "../testing";

useGames();

const wait = (seconds: number): void => {
  vi.advanceTimersByTime(seconds * 1_000);
  flush();
};
const said = (): string => document.querySelector('[data-testid="alefBetWheel.said"]')?.textContent ?? "";

it("counts what was said until the time is up, and starts only when asked", () => {
  const { game } = show("SayItFast");
  wait(60);
  expect(has("I said it")).toBe(false);
  press("Start");
  // The sound is the answer, so it is not said first.
  expect(played).toEqual([]);
  const before = soundNow(game.wheel);
  press("I said it");
  expect(played).toHaveLength(1);
  expect(played[0]).toMatch(/\/.*mp3/);
  expect(soundNow(game.wheel)).not.toEqual(before);
  press("Skip");
  press("I said it");
  expect([said(), points]).toEqual(["2", [0, 1, 2]]);
  // The student does not turn this wheel.
  const now = game.wheel.turning.ring.get();
  key("ArrowLeft");
  expect(game.wheel.turning.ring.get()).toBe(now);
  wait(29);
  expect(document.querySelector('[role="timer"]')?.textContent).toBe("1seconds");
  wait(1);
  expect(text()).toContain("You said 2 sounds in 30 seconds.");
  expect(attempts).toEqual([[{ label: "2 sounds in 30 seconds · full score from 8", points: 2, max_points: 8, mistakes: 0 }]]);
  wait(60);
  press("Play again");
  expect(said()).toBe("0");
});

it("counts what is said above the full score as points that could be earned", () => {
  show("SayItFast", { settings: { time_limit: 4 } });
  press("Start");
  for (const _sound of [1, 2, 3]) press("I said it");
  wait(4);
  expect([points.at(-1), maxPoints.at(-1)]).toEqual([3, 3]);
  expect(attempts).toEqual([[{ label: "3 sounds in 4 seconds · full score from 1", points: 1, max_points: 1, mistakes: 0 }]]);
});

it("stops the clock while the student cannot play, and leaves Skip and the sound out", () => {
  let isLive = true;
  show("SayItFast", { settings: { time_limit: 60, allow_skip: false, play_sounds: false }, env: { isLive: () => isLive } });
  press("Start");
  isLive = false;
  wait(100);
  expect(document.querySelector('[role="timer"]')?.textContent).toBe("60seconds");
  isLive = true;
  press("I said it");
  expect([has("Skip"), played]).toEqual([false, ["right"]]);
});
