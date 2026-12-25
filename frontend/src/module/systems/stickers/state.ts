// The stickers of a board while it is edited: the list, the selection, and the shared text editor.
//
// Owns: components/src/stickers/state.rs. A kind that keeps more than a sticker per item (Drag & Drop) gives an
// adapter for its item type; every other kind uses createPlainStickers. The operations are actions.ts.
// Consumers: the design kinds' bases, systems/stickers/{sprite,text,embed}. Cases: actions.test.ts, state.test.ts.
// No React and no component is reachable from here.
import type { GroupsDesignSticker } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { TextEditor } from "../text/state";
import type { TransformState } from "../transform/state";
import type { StickersCallbacks } from "./callbacks";
import { createEmbedSticker, embedStickerToRaw, type EmbedSticker } from "./embed/state";
import { withCurrentTags } from "./legacy-tags";
import { createSpriteSticker, spriteStickerToRaw, type SpriteSticker } from "./sprite/state";
import { createText, textToRaw, type Text as TextSticker } from "./text/state";

export type { EmbedSticker, SpriteSticker, TextSticker };

export type Sticker =
  | { readonly kind: "Sprite"; readonly sprite: SpriteSticker }
  | { readonly kind: "Text"; readonly text: TextSticker }
  | { readonly kind: "Embed"; readonly embed: EmbedSticker };

/** AsSticker: how a list of T holds its stickers. */
export interface AsSticker<T> {
  sticker(item: T): Sticker;
  newFromSticker(sticker: Sticker): T;
  /** A copy of `item` around its already duplicated sticker. */
  duplicateWithSticker(item: T, sticker: Sticker): T;
}

export interface Stickers<T = Sticker> {
  readonly list: Mutable<readonly T[]>;
  readonly selectedIndex: Mutable<number | null>;
  readonly textEditor: TextEditor;
  readonly callbacks: StickersCallbacks<T>;
  readonly as: AsSticker<T>;
}

const PLAIN: AsSticker<Sticker> = { sticker: (item) => item, newFromSticker: (sticker) => sticker, duplicateWithSticker: (_item, sticker) => sticker };

/** Stickers::new: an empty list; replaceAll fills it. */
export function createStickers<T>(textEditor: TextEditor, callbacks: StickersCallbacks<T>, as: AsSticker<T>): Stickers<T> {
  return { list: createMutable<readonly T[]>([]), selectedIndex: createMutable<number | null>(null), textEditor, callbacks, as };
}

/** Stickers::<Sticker>::new. */
export function createPlainStickers(textEditor: TextEditor, callbacks: StickersCallbacks<Sticker>): Stickers {
  return createStickers(textEditor, callbacks, PLAIN);
}

/** Sticker::new: every finished move, turn or resize of it is a change of the list. */
export function createSticker<T>(stickers: Stickers<T>, saved: GroupsDesignSticker): Sticker {
  const raw = withCurrentTags(saved);
  const onTransformFinished = (): void => callChange(stickers);
  if ("Sprite" in raw) return { kind: "Sprite", sprite: createSpriteSticker(raw.Sprite, onTransformFinished) };
  if ("Text" in raw) return { kind: "Text", text: createText(stickers.textEditor, raw.Text, onTransformFinished) };
  return { kind: "Embed", embed: createEmbedSticker(raw.Embed, onTransformFinished) };
}

export function stickerToRaw(sticker: Sticker): GroupsDesignSticker {
  switch (sticker.kind) {
    case "Sprite":
      return { Sprite: spriteStickerToRaw(sticker.sprite) };
    case "Text":
      return { Text: textToRaw(sticker.text) };
    case "Embed":
      return { Embed: embedStickerToRaw(sticker.embed) };
  }
}

/** Sticker::transform. */
export function stickerTransformState(sticker: Sticker): TransformState {
  switch (sticker.kind) {
    case "Sprite":
      return sticker.sprite.transform;
    case "Text":
      return sticker.text.transform;
    case "Embed":
      return sticker.embed.transform;
  }
}

/** Stickers::to_raw. */
export function stickersToRaw<T>(stickers: Stickers<T>): GroupsDesignSticker[] {
  return stickers.list.get().map((item) => stickerToRaw(stickers.as.sticker(item)));
}

/** Stickers::replace_all. The selection stays, and nothing is saved. */
export function replaceAll<T>(stickers: Stickers<T>, items: readonly T[]): void {
  stickers.list.set([...items]);
}

// ---------- lookups (now, untracked) ----------

/** Stickers::map without the closure: the item at an index. */
export function getItem<T>(stickers: Stickers<T>, index: number): T | null {
  return stickers.list.get()[index] ?? null;
}

/** Stickers::get. */
export function getSticker<T>(stickers: Stickers<T>, index: number): Sticker | null {
  const item = getItem(stickers, index);
  return item === null ? null : stickers.as.sticker(item);
}

export function getStickerRaw<T>(stickers: Stickers<T>, index: number): GroupsDesignSticker | null {
  const sticker = getSticker(stickers, index);
  return sticker === null ? null : stickerToRaw(sticker);
}

export function getAsText<T>(stickers: Stickers<T>, index: number): TextSticker | null {
  const sticker = getSticker(stickers, index);
  return sticker?.kind === "Text" ? sticker.text : null;
}

export function getCurrentAsText<T>(stickers: Stickers<T>): TextSticker | null {
  const index = stickers.selectedIndex.get();
  return index === null ? null : getAsText(stickers, index);
}

// ---------- selection (tracked) ----------

/** selected_signal, read reactively. */
export function isSelected<T>(stickers: Stickers<T>, index: () => number | null): boolean {
  const own = index();
  const selected = stickers.selectedIndex.signal();
  return own !== null && selected !== null && own === selected;
}

/**
 * isSelected for a `<Show keyed>`: a new object each time the selection or the index is set. selected_signal does not
 * dedupe, so selecting the selected sticker again, or moving it in the list, makes a new transform box: it takes the
 * focus again and its menu button hides for a second again.
 */
export function selectedEmission<T>(stickers: Stickers<T>, index: () => number | null): { readonly selected: true } | null {
  return isSelected(stickers, index) ? { selected: true } : null;
}

// ---------- callbacks ----------

/** Stickers::call_change. Saving and history are the module's. */
export function callChange<T>(stickers: Stickers<T>): void {
  stickers.callbacks.onChange?.(stickers.list.get());
}
