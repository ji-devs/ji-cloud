// Data and stage sizes of the sticker tests. Consumers: the tests under systems/stickers and systems/transform.
import { flush } from "solid-js";
import type { Embed, EmbedHost, GroupsDesignSticker, Sprite, Transform } from "../../../contract/index";
import { identityTransform } from "../../../lib/module-body/body";
import { textFromStr } from "../../../lib/module-body/design";
import { EMPTY_RESIZE_INFO, setResizeInfo, type ResizeInfo } from "../../../lib/stage";
import { createTextEditor } from "../text/state";
import { createPlainStickers, createSticker, replaceAll, type Stickers } from "./state";

/** A 1920x1080 stage at a scale, with its top left corner at (x, y) in the window. */
export function stage(scale: number, x = 0, y = 0): ResizeInfo {
  const width = 1920 * scale;
  const height = 1080 * scale;
  return { ...EMPTY_RESIZE_INFO, scale, x, y, width, height, contentWidth: width, contentHeight: height };
}

export function setStage(scale: number, x = 0, y = 0): void {
  setResizeInfo(stage(scale, x, y));
  flush();
}

export function at(x: number, y: number): Transform {
  return { ...identityTransform(), translation: [x, y, 0] };
}

export const sprite = (change: Partial<Sprite> = {}): Sprite => ({
  image: { id: "11111111-1111-1111-1111-111111111111", lib: "Global", kind: "png" },
  transform: identityTransform(),
  effects: [],
  flip_horizontal: false,
  flip_vertical: false,
  hover_animation: null,
  hidden: null,
  ...change,
});

export const embed = (host: EmbedHost): Embed => ({ host, transform: identityTransform() });
export const text = (value: string): GroupsDesignSticker => ({ Text: textFromStr(value) });

/** A board, and the calls of its callbacks. */
export function createBoard(raw: readonly GroupsDesignSticker[]) {
  const calls: string[] = [];
  const editor = createTextEditor(() => "Chalkboard", null, {});
  const stickers: Stickers = createPlainStickers(editor, {
    onChange: (list) => calls.push(`save ${list.length}`),
    onIndexChange: (change) => calls.push(change.kind === "Move" ? `move ${change.oldIndex}>${change.newIndex}` : `remove ${change.index}`),
  });
  replaceAll(stickers, raw.map((sticker) => createSticker(stickers, sticker)));
  return { stickers, calls };
}
