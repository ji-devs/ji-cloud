import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Image } from "../../../contract/index";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../lib/stage";
import { click, component, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { moveForward } from "./actions";
import { getAsText, type Stickers as StickersState } from "./state";
import { VIDEO_EDITOR_EMBED_TAGS } from "./embed/tags";
import { Stickers } from "./stickers";
import { at, createBoard, setStage, sprite, text } from "./testing";

vi.mock("../../../lib/image-effects", () => ({
  createImageEffect: (image: Image) => Promise.resolve({ width: 200, height: 100, finalize: () => undefined, toBlobUrl: () => Promise.resolve(`${image.id}.png`) }),
}));

beforeEach(() => {
  stubBrowser();
  document.elementFromPoint = () => null;
  setStage(0.5);
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

const picture = (id: string, x = 0) => ({ Sprite: sprite({ image: { id, lib: "Global", kind: "png" }, transform: at(x, 0) }) }) as const;
const boxes = () => document.querySelectorAll('[data-component="TransformBox"]').length;
const pictures = () => [...document.querySelectorAll<HTMLImageElement>('[data-testid="board.stickerImage"]')];
const press = (key: string, init: KeyboardEventInit = {}): void => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, ...init }));
  flush();
};
async function show(stickers: StickersState): Promise<void> {
  mount(() => <Stickers stickers={stickers} embedTags={VIDEO_EDITOR_EMBED_TAGS} />);
  await vi.waitFor(() => { flush(); expect(pictures().length).toBeGreaterThan(0); });
}

it("shows the pictures in order, and the box of the one that was clicked", async () => {
  const { stickers } = createBoard([picture("a"), picture("b", 0.1)]);
  await show(stickers);
  expect(pictures().map((image) => image.getAttribute("src"))).toEqual(["a.png", "b.png"]);
  const box = get('[data-testid="board.sticker"]', HTMLElement);
  expect(box.dataset["sticker"]).toBe("sprite");
  expect([box.style.position, box.style.width, box.style.cursor]).toEqual(["absolute", "200rem", "pointer"]);
  expect(boxes()).toBe(0);
  const second = pictures()[1];
  if (second === undefined) throw new Error("no second picture");
  click(second);
  expect([stickers.selectedIndex.get(), boxes()]).toEqual([1, 1]);
  const before = component("TransformBox");
  click(second);
  // Selecting it again makes a new box.
  expect(component("TransformBox")).not.toBe(before);
  moveForward(stickers, 0);
  flush();
  expect(pictures().map((image) => image.getAttribute("src"))).toEqual(["b.png", "a.png"]);
  expect([stickers.selectedIndex.get(), boxes()]).toEqual([1, 1]);
});

it("deletes the selected sticker with one key press, and only that one", async () => {
  const { stickers, calls } = createBoard([picture("a"), picture("b"), picture("c")]);
  await show(stickers);
  press("Delete");
  expect(calls).toEqual([]);
  stickers.selectedIndex.set(0);
  flush();
  press("a");
  press("Backspace");
  expect(calls).toEqual([]);
  press("Delete");
  expect(calls).toEqual(["save 2", "remove 0"]);
  expect([stickers.selectedIndex.get(), boxes()]).toEqual([null, 0]);
  expect(pictures().map((image) => image.getAttribute("src"))).toEqual(["b.png", "c.png"]);
});

it("keeps a text that is being edited or that may not be deleted", async () => {
  const { stickers, calls } = createBoard([picture("a"), text("one")]);
  await show(stickers);
  const second = getAsText(stickers, 1);
  second?.canDelete.set(false);
  stickers.selectedIndex.set(1);
  flush();
  press("Delete");
  second?.canDelete.set(true);
  second?.isEditing.set(true);
  press("Delete");
  expect(calls).toEqual([]);
  second?.isEditing.set(false);
  press("Delete");
  expect(calls).toEqual(["save 1", "remove 1"]);
});

it("keeps the selected sticker when Delete is pressed in a field", async () => {
  const { stickers, calls } = createBoard([picture("a")]);
  await show(stickers);
  stickers.selectedIndex.set(0);
  flush();
  const field = document.body.appendChild(document.createElement("input"));
  const editor = document.body.appendChild(document.createElement("div"));
  editor.setAttribute("contenteditable", "true");
  for (const element of [field, editor]) element.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
  expect(calls).toEqual([]);
  editor.setAttribute("contenteditable", "false");
  editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
  expect(calls).toEqual(["save 0", "remove 0"]);
});
