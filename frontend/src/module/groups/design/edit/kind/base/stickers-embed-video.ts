// The stickers of the Video and Embed editors, and which of them is "the embed" that the picker and the settings change.
//
// Owns: the part of Base::new that is the same in entry/module/{embed,video}/edit/src/base/state.rs:104-191: the list and
// the task that reads its changes (its SignalVec). Consumers: kinds/{embed,video}/edit/base/state.ts.
// Cases: stickers-embed-video.test.ts.
import type { GroupsDesignSticker } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { StickersCallbacks } from "../../../../../systems/stickers/callbacks";
import { createPlainStickers, createSticker, replaceAll, type EmbedSticker, type Sticker, type Stickers } from "../../../../../systems/stickers/state";
import type { TextEditor } from "../../../../../systems/text/state";

export interface StickersWithEmbed {
  readonly stickers: Stickers;
  /** The embed in the list. Set anew, also to the same one, for every sticker that is deleted. */
  readonly embed: Mutable<EmbedSticker | null>;
}

export function createStickersWithEmbed(textEditor: TextEditor, callbacks: StickersCallbacks<Sticker>, saved: readonly GroupsDesignSticker[]): StickersWithEmbed {
  const plain = createPlainStickers(textEditor, callbacks);
  const embed = createMutable<EmbedSticker | null>(null);
  const stickers: Stickers = { ...plain, list: withListener(plain.list, (previous, next) => followList(embed, previous, next)) };
  replaceAll(plain, saved.map((sticker) => createSticker(stickers, sticker)));
  embed.set(firstEmbed(plain.list.get()));
  return { stickers, embed };
}

function firstEmbed(list: readonly Sticker[]): EmbedSticker | null {
  return list.find((sticker) => sticker.kind === "Embed")?.embed ?? null;
}

/**
 * Legacy behavior: entry/module/video/edit/src/base/state.rs:147-191 (PB-Q-video-07): an embed that is added becomes the
 * embed, wherever it is in the list, while a delete looks for the first one again. A new order changes nothing.
 */
function followList(embed: Mutable<EmbedSticker | null>, previous: readonly Sticker[], next: readonly Sticker[]): void {
  if (next.length < previous.length) {
    embed.set(firstEmbed(next));
    return;
  }
  const known = new Set(previous);
  for (const sticker of next) {
    if (!known.has(sticker) && sticker.kind === "Embed") embed.set(sticker.embed);
  }
}

/** The same Mutable; `onSet` runs after every write. */
function withListener<T>(mutable: Mutable<T>, onSet: (previous: T, next: T) => void): Mutable<T> {
  const set = (next: T): void => {
    const previous = mutable.replace(next);
    onSet(previous, next);
  };
  return {
    get: mutable.get,
    signal: mutable.signal,
    set,
    update: (change) => {
      const next = change(mutable.get());
      set(next);
      return next;
    },
    setNeq: (next) => {
      if (next !== mutable.get()) set(next);
    },
    replace: (next) => {
      const previous = mutable.get();
      set(next);
      return previous;
    },
  };
}
