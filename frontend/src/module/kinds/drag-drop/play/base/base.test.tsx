// A saved embed that cannot be shown leaves its place empty, and the game goes on.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DragDropContent, Item } from "../../../../../contract/index";
import { identityTransform } from "../../../../../lib/module-body/body";
import { portingDefects } from "../../../../../lib/crash";
import { CrashBoundary } from "../../../../../ui/crash-boundary";
import { mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import { DragDropView } from "./base";
import type { Base } from "./state";
import { game, item } from "./testing";

// A server build traps: a crash leaves the page in use, and each one is an uncaught error.
vi.mock(import("../../../../../lib/env"), async (original) => ({ ...(await original()), PANIC_MODE: "trap" as const }));

let reported: string[] = [];
const onWindowError = (event: ErrorEvent): void => {
  reported.push(String(event.error));
  event.preventDefault();
};
beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
  reported = [];
  window.addEventListener("error", onWindowError);
});
afterEach(() => {
  window.removeEventListener("error", onWindowError);
  unmountAll();
  vi.useRealTimers();
});

const bad = (kind: Item["kind"]): Item => ({ sticker: { Embed: { host: { Edpuzzle: { url: "x" } }, transform: identityTransform() } }, kind });
const INTERACTIVE = { Interactive: { audio: null, target_transform: null } };

function open(hint: "Highlight" | "None", items: Item[]): Base {
  const content: Partial<DragDropContent> = { items, play_settings: { hint, time_limit: null } };
  const base = game(content);
  mount(() => <CrashBoundary><DragDropView base={base} /></CrashBoundary>);
  return base;
}
/** The backgrounds, the stickers, the layers of areas and the wrapper's children. */
function onPage(): number[] {
  const count = (selector: string): number => document.querySelectorAll(selector).length;
  return [count('[data-testid="board.background"]'), count('[data-testid="board.sticker"]'), count("svg"), document.querySelector('[data-slot="main"]')?.childElementCount ?? 0];
}

it("shows the items and the areas when every sticker can be shown", () => {
  open("None", [item("a", "Static"), item("b", "Interactive")]);
  expect(onPage()).toEqual([1, 2, 1, 2]);
  expect(reported).toEqual([]);
});

it("a broken embed that stands still or can be dragged takes nothing else away", () => {
  open("None", [item("a", "Static"), bad("Static"), bad(INTERACTIVE), item("b", "Interactive")]);
  expect(onPage()).toEqual([1, 4, 1, 2]);
  expect(reported).toEqual([]);
  expect(portingDefects()).toBe(0);
});

it("the hints with a broken embed show the areas, and the play follows", () => {
  open("Highlight", [item("a", "Static"), bad("Static")]);
  expect(document.querySelectorAll('[data-testid="board.sticker"]')).toHaveLength(2);
  vi.advanceTimersByTime(500);
  flush();
  expect(document.querySelectorAll('[data-testid="board.sticker"]')).toHaveLength(2);
  expect(reported).toEqual([]);
});
