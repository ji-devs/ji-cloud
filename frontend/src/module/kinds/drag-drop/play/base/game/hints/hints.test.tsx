import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { flush } from "solid-js";
import { mount, unmountAll } from "../../../../../../../ui/overlay/testing";
import { pointer, stickers } from "../../../../testing";
import { DragDropView } from "../../base";
import type { Base } from "../../state";
import { game, item } from "../../testing";

vi.mock("../../../../../../systems/stickers/stickers-raw", () => import("../../../../testing"));
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

const layers = (): number => document.querySelectorAll("svg").length;
function open(hint: "Highlight" | "None"): Base {
  const base = game({ items: [item("a", "Static"), item("b", "Interactive")], play_settings: { hint, time_limit: null } });
  base.playPhase.set("PreStart");
  mount(() => <DragDropView base={base} />);
  return base;
}
const isDraggable = (): boolean => stickers()[1]?.style.cursor === "pointer";
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};

it("highlights the areas for a moment once the play has started, and not before", () => {
  const base = open("Highlight");
  wait(5000);
  expect([layers(), isDraggable()]).toEqual([0, false]);
  expect(stickers().map((sticker) => sticker.textContent)).toEqual(["a", "b"]);
  base.playPhase.set("Playing");
  flush();
  expect(layers()).toBe(1);
  wait(1499);
  expect(isDraggable()).toBe(false);
  wait(1);
  expect(isDraggable()).toBe(true);
});

it("ends the highlight in time when the play stops before that", () => {
  const base = open("Highlight");
  base.playPhase.set("Playing");
  flush();
  wait(1000);
  base.playPhase.set({ Ending: null });
  flush();
  expect(layers()).toBe(0);
  wait(500);
  expect(isDraggable()).toBe(true);
});

it("ends the highlight at a press, but not at one before the play", () => {
  const base = open("Highlight");
  pointer("pointerdown", 0, 0);
  expect(isDraggable()).toBe(false);
  base.playPhase.set("Playing");
  flush();
  pointer("pointerdown", 0, 0);
  expect(isDraggable()).toBe(true);
});

it("can be played at once without a hint", () => {
  open("None");
  expect(isDraggable()).toBe(true);
});
