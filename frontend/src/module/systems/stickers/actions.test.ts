import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Image } from "../../../contract/index";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../lib/stage";
import { addEmbed, addSprite, addText, deleteIndex, duplicate, leaveCurrentText, moveBackward, moveForward, moveToBack, moveToFront, selectIndex, setCurrentTextValue } from "./actions";
import { createStickers, getAsText, getCurrentAsText, stickersToRaw, stickerToRaw, type Sticker, type Stickers } from "./state";
import { at, createBoard, setStage, sprite, text } from "./testing";
import { createTextEditor } from "../text/state";
import type { Text } from "./text/state";

const image = (letter: string): Image => ({ id: letter.repeat(8), lib: "Global", kind: "png" });
const board = (letters: string) => createBoard([...letters].map((letter) => ({ Sprite: sprite({ image: image(letter) }) })));
const order = (stickers: Stickers): string => stickersToRaw(stickers).map((raw) => ("Sprite" in raw ? raw.Sprite.image.id.charAt(0) : "?")).join("");

beforeEach(() => setStage(1));
afterEach(() => setResizeInfo(EMPTY_RESIZE_INFO));

describe("order", () => {
  it("moves one place and saves, then tells the new index", () => {
    const { stickers, calls } = board("abc");
    moveForward(stickers, 0);
    expect([order(stickers), stickers.selectedIndex.get()]).toEqual(["bac", 1]);
    moveBackward(stickers, 2);
    expect([order(stickers), stickers.selectedIndex.get()]).toEqual(["bca", 1]);
    expect(calls).toEqual(["save 3", "move 0>1", "save 3", "move 2>1"]);
  });

  it("does nothing at the ends for one place, but saves for all the way", () => {
    const { stickers, calls } = board("abc");
    moveForward(stickers, 2);
    moveBackward(stickers, 0);
    expect([order(stickers), stickers.selectedIndex.get(), calls]).toEqual(["abc", null, []]);
    moveToFront(stickers, 2);
    moveToBack(stickers, 0);
    expect([order(stickers), calls]).toEqual(["abc", ["save 3", "move 2>2", "save 3", "move 0>0"]]);
  });

  it("moves all the way", () => {
    const { stickers } = board("abcd");
    moveToFront(stickers, 1);
    expect(order(stickers)).toBe("acdb");
    moveToBack(stickers, 2);
    expect([order(stickers), stickers.selectedIndex.get()]).toEqual(["dacb", 0]);
  });
});

describe("delete", () => {
  it("ends the selection of a deleted sticker, and keeps that of another", () => {
    const { stickers, calls } = board("abc");
    selectIndex(stickers, 1);
    deleteIndex(stickers, 0);
    expect([order(stickers), stickers.selectedIndex.get(), calls]).toEqual(["bc", 0, ["save 2", "remove 0"]]);
    deleteIndex(stickers, 0);
    expect([order(stickers), stickers.selectedIndex.get()]).toEqual(["c", null]);
  });
  it("crashes on an index that is not there", () => {
    expect(() => deleteIndex(board("a").stickers, 1)).toThrow("removal index (is 1) should be < len (is 1)");
  });
});

describe("add and duplicate", () => {
  it("puts a copy on top, a little right and up, selected, without an index change", () => {
    const { stickers, calls } = createBoard([{ Sprite: sprite({ transform: at(0.1, 0.1), flip_vertical: true }) }, text("x")]);
    duplicate(stickers, 0);
    const raw = stickersToRaw(stickers)[2];
    expect(raw).toMatchObject({ Sprite: { flip_vertical: true, transform: { translation: [0.11, 0.1 - 0.01, 0] } } });
    expect([stickers.selectedIndex.get(), calls]).toEqual([2, ["save 3"]]);
    duplicate(stickers, 9);
    expect(calls).toHaveLength(1);
  });

  it("keeps the caller's data through the adapter", () => {
    interface Item { readonly sticker: Sticker; readonly tag: string }
    const stickers: Stickers<Item> = createStickers<Item>(createTextEditor(() => "Blank", null, {}), {}, {
      sticker: (item) => item.sticker,
      newFromSticker: (sticker) => ({ sticker, tag: "new" }),
      duplicateWithSticker: (item, sticker) => ({ sticker, tag: `copy of ${item.tag}` }),
    });
    addSprite(stickers, image("a"));
    duplicate(stickers, 0);
    expect(stickers.list.get().map((item) => item.tag)).toEqual(["new", "copy of new"]);
  });

  it("adds each kind in the middle", () => {
    const { stickers } = createBoard([]);
    addSprite(stickers, image("a"));
    addText(stickers, "{}");
    addEmbed(stickers, { Quizlet: { url: "603057919" } });
    expect(stickers.list.get().map((item) => item.kind)).toEqual(["Sprite", "Text", "Embed"]);
    for (const item of stickers.list.get()) {
      const raw = stickerToRaw(item);
      const content = "Sprite" in raw ? raw.Sprite : "Text" in raw ? raw.Text : raw.Embed;
      expect(content.transform).toEqual(at(0, 0));
    }
  });
});

it("stops editing a text when something else is selected or added", () => {
  const { stickers } = createBoard([text("one"), { Sprite: sprite() }]);
  const edited = getAsText(stickers, 0);
  selectIndex(stickers, 0);
  edited?.isEditing.set(true);
  addSprite(stickers, image("a"));
  expect(edited?.isEditing.get()).toBe(false);
  selectIndex(stickers, 0);
  edited?.isEditing.set(true);
  selectIndex(stickers, 1);
  expect(edited?.isEditing.get()).toBe(false);
});

it("leaving a text without letters deletes it, unless it has a box colour, may not be deleted, or the window lost the focus", () => {
  const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const leave = (value: string, prepare: (edited: Text) => void = () => undefined): number => {
    const { stickers } = createBoard([text("one"), { Sprite: sprite() }]);
    selectIndex(stickers, 0);
    const edited = getAsText(stickers, 0);
    if (edited === null) throw new Error("no text");
    edited.isEditing.set(true);
    edited.value.set(value);
    prepare(edited);
    leaveCurrentText(stickers);
    expect(edited.isEditing.get()).toBe(false);
    return stickers.list.get().length;
  };
  const stored = (letters: string, more = {}): string => JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: letters }] }], ...more });
  expect([leave(""), leave(stored("")), leave(stored(" \n"))]).toEqual([1, 1, 1]);
  expect([leave(stored("a")), leave(stored("", { boxColor: "#FF0000FF" })), leave("{")]).toEqual([2, 2, 2]);
  expect(leave("", (edited) => edited.canDelete.set(false))).toBe(2);
  hasFocus.mockReturnValue(false);
  expect(leave("")).toBe(2);
  hasFocus.mockReturnValue(true);
  const frame = document.body.appendChild(document.createElement("iframe"));
  frame.focus();
  expect(leave("")).toBe(2);
  frame.remove();
  hasFocus.mockRestore();
});

it("changes the selected text only, and saves", () => {
  const { stickers, calls } = createBoard([text("one"), { Sprite: sprite() }]);
  setCurrentTextValue(stickers, "new");
  expect(calls).toEqual([]);
  selectIndex(stickers, 0);
  setCurrentTextValue(stickers, "new");
  expect(getCurrentAsText(stickers)?.value.get()).toBe("new");
  selectIndex(stickers, 1);
  setCurrentTextValue(stickers, "newer");
  expect(calls).toEqual(["save 2"]);
});
