// Editing the list of stickers: add, duplicate, reorder, delete, select.
//
// Owns: components/src/stickers/actions.rs. Every edit calls onChange, which saves; deleting and moving then call
// onIndexChange. Consumers: stickers.tsx, the sticker menus, the design kinds' sidebars.
// Cases: actions.test.ts.
import type { EmbedHost, GroupsDesignSticker, Image, Transform } from "../../../contract/index";
import { panic } from "../../../lib/crash";
import { nudgeForDuplicate } from "../../../lib/math/transform";
import { textFromValue } from "../../../lib/module-body/design";
import type { StickerIndexChange } from "./callbacks";
import { newEmbed } from "./embed/types/types";
import { newSprite } from "./sprite/ext";
import { callChange, createSticker, getCurrentAsText, getItem, getStickerRaw, type Stickers } from "./state";
import { isInvisibleText, setTextValue } from "./text/state";

function withTransform(raw: GroupsDesignSticker, change: (transform: Transform) => Transform): GroupsDesignSticker {
  if ("Sprite" in raw) return { Sprite: { ...raw.Sprite, transform: change(raw.Sprite.transform) } };
  if ("Text" in raw) return { Text: { ...raw.Text, transform: change(raw.Text.transform) } };
  return { Embed: { ...raw.Embed, transform: change(raw.Embed.transform) } };
}

/** Adds a copy, moved a little right and up, on top and selected. */
export function duplicate<T>(stickers: Stickers<T>, index: number): void {
  const raw = getStickerRaw(stickers, index);
  const item = getItem(stickers, index);
  if (raw === null || item === null) return;
  addSticker(stickers, stickers.as.duplicateWithSticker(item, createSticker(stickers, withTransform(raw, nudgeForDuplicate))));
}

/** MutableVec::move_from_to. */
function moveFromTo<T>(stickers: Stickers<T>, from: number, to: number): void {
  const list = [...stickers.list.get()];
  if (from < 0 || from >= list.length) panic(`removal index (is ${from}) should be < len (is ${list.length})`);
  if (from === to) return;
  list.splice(to, 0, ...list.splice(from, 1));
  stickers.list.set(list);
}

function moveTo<T>(stickers: Stickers<T>, from: number, to: number): void {
  moveFromTo(stickers, from, to);
  selectIndex(stickers, to);
  callChange(stickers);
  callIndexChange(stickers, { kind: "Move", oldIndex: from, newIndex: to });
}

/** One place up. Nothing happens, and nothing is saved, for the topmost sticker. */
export function moveForward<T>(stickers: Stickers<T>, index: number): void {
  if (index < stickers.list.get().length - 1) moveTo(stickers, index, index + 1);
}

/** One place down. Nothing happens, and nothing is saved, for the lowest sticker. */
export function moveBackward<T>(stickers: Stickers<T>, index: number): void {
  if (index > 0) moveTo(stickers, index, index - 1);
}

/** Saves also when the sticker is there already. */
export function moveToBack<T>(stickers: Stickers<T>, index: number): void {
  moveTo(stickers, index, 0);
}

/** Saves also when the sticker is there already. */
export function moveToFront<T>(stickers: Stickers<T>, index: number): void {
  moveTo(stickers, index, stickers.list.get().length - 1);
}

/** On top of the others, and the selection stays on its sticker. */
export function raiseToTop<T>(stickers: Stickers<T>, index: number): void {
  const list = stickers.list.get();
  const selected = stickers.selectedIndex.get();
  const selectedItem = selected === null ? undefined : list[selected];
  const last = list.length - 1;
  moveFromTo(stickers, index, last);
  if (selectedItem !== undefined) stickers.selectedIndex.setNeq(stickers.list.get().indexOf(selectedItem));
  callChange(stickers);
  callIndexChange(stickers, { kind: "Move", oldIndex: index, newIndex: last });
}

/** The selection stays on its sticker; it ends with the sticker that is deleted. */
export function deleteIndex<T>(stickers: Stickers<T>, index: number): void {
  const list = stickers.list.get();
  if (index < 0 || index >= list.length) panic(`removal index (is ${index}) should be < len (is ${list.length})`);
  const selected = stickers.selectedIndex.get();
  if (selected !== null && selected >= index) stickers.selectedIndex.set(selected === index ? null : selected - 1);
  stickers.list.set(list.filter((_item, at) => at !== index));
  callChange(stickers);
  callIndexChange(stickers, { kind: "RemoveAt", index });
}

export function addSprite<T>(stickers: Stickers<T>, image: Image): void {
  addSticker(stickers, stickers.as.newFromSticker(createSticker(stickers, { Sprite: newSprite(image) })));
}

/** `value` is the text editor's JSON. */
export function addText<T>(stickers: Stickers<T>, value: string): void {
  addSticker(stickers, stickers.as.newFromSticker(createSticker(stickers, { Text: textFromValue(value) })));
}

export function addEmbed<T>(stickers: Stickers<T>, host: EmbedHost): void {
  addSticker(stickers, stickers.as.newFromSticker(createSticker(stickers, { Embed: newEmbed(host) })));
}

/** On top and selected. */
export function addSticker<T>(stickers: Stickers<T>, item: T): void {
  stopCurrentTextEditing(stickers);
  const list = [...stickers.list.get(), item];
  stickers.list.set(list);
  stickers.selectedIndex.setNeq(list.length - 1);
  callChange(stickers);
}

export function selectIndex<T>(stickers: Stickers<T>, index: number): void {
  stopCurrentTextEditing(stickers);
  stickers.selectedIndex.set(index);
}

/**
 * Legacy behavior: the text editor's change goes to the selected sticker, whichever one was being edited
 * (frontend/apps/crates/components/src/stickers/actions.rs:178-183, PB-Q-text-33).
 */
export function setCurrentTextValue<T>(stickers: Stickers<T>, value: string): void {
  const text = getCurrentAsText(stickers);
  if (text === null) return;
  setTextValue(text, value);
  callChange(stickers);
}

export function stopCurrentTextEditing<T>(stickers: Stickers<T>): void {
  getCurrentAsText(stickers)?.isEditing.setNeq(false);
}

/**
 * The author left the text that is being edited. One without letters and without a box colour would stay as something
 * nobody can see, so it is deleted; not when the focus went to another window or into a frame (Sefaria, Dicta), since
 * the author may come back to type or paste.
 */
export function leaveCurrentText<T>(stickers: Stickers<T>): void {
  const text = getCurrentAsText(stickers);
  const index = stickers.selectedIndex.get();
  if (text === null || index === null || !text.isEditing.get()) return;
  text.isEditing.setNeq(false);
  const isStillHere = document.hasFocus() && !(document.activeElement instanceof HTMLIFrameElement);
  if (isStillHere && text.canDelete.get() && isInvisibleText(text.value.get())) deleteIndex(stickers, index);
}

/** Stickers::call_index_change. */
export function callIndexChange<T>(stickers: Stickers<T>, change: StickerIndexChange): void {
  stickers.callbacks.onIndexChange?.(change);
}
