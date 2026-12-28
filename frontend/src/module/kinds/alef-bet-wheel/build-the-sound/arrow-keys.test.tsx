import { flush } from "solid-js";
import { expect, it } from "vitest";
import { has, press, show, useGames } from "../testing";

useGames();

function arrow(target: Element): boolean {
  const event = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  flush();
  return event.defaultPrevented;
}
const button = (name: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll("button")].find((element) => element.textContent.trim() === name || element.getAttribute("aria-label") === name);
  if (found === undefined) throw new Error(`no button ${name}`);
  return found;
};

it("turns the wheel once with an arrow key on any button of the game", () => {
  const { game } = show("BuildTheSound");
  const from = game.wheel.turning.ring.get();
  expect(arrow(button("Next letter"))).toBe(true);
  expect(arrow(button("Check"))).toBe(true);
  expect(game.wheel.turning.ring.get()).toBe(from + 2);
  expect(arrow(document.querySelector('[data-testid="wheel.wheel"]') ?? document.body)).toBe(true);
  expect(game.wheel.turning.ring.get()).toBe(from + 3);
});

it("leaves the arrow keys to the JIG player until the student is in the game", () => {
  const { game } = show("BuildTheSound");
  const from = game.wheel.turning.ring.get();
  expect([arrow(document.body), game.wheel.turning.ring.get()]).toEqual([false, from]);
  // Its button is gone after a press, and the focus with it.
  button("Check").dispatchEvent(new Event("pointerdown", { bubbles: true }));
  press("Check");
  expect([arrow(document.body), game.wheel.turning.ring.get()]).toEqual([true, from + 1]);
  document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  expect([arrow(document.body), has("Next letter")]).toEqual([false, true]);
});
