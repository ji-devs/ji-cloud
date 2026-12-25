// The items of a Drag & Drop game while it is played: where each one is, how it is dragged and whether it is placed.
//
// Owns: entry/module/drag-drop/play/src/base/game/playing/state.rs.
// Consumers: actions.ts, playing.tsx. Cases: actions.test.ts, playing.test.tsx.
import type { Audio, GroupsDesignSticker, Interactive, Transform } from "../../../../../../../contract/index";
import type { Drag } from "../../../../../../../lib/drag";
import { stickerTransform } from "../../../../../../../lib/module-body/design";
import { isInteractive } from "../../../../../../../lib/module-body/drag-drop";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { StickerHitSource } from "../../../../../../systems/collision/stickers-traces/pixels";
import type { Game } from "../state";

export interface PlayState {
  readonly game: Game;
  readonly items: readonly PlayItem[];
}

export type PlayItem = { readonly kind: "Static"; readonly sticker: GroupsDesignSticker } | { readonly kind: "Interactive"; readonly item: InteractiveItem };

export interface InteractiveItem {
  readonly sticker: GroupsDesignSticker;
  readonly completed: Mutable<boolean>;
  readonly audio: Audio | null;
  /** Where an older body has it placed; null for none. */
  readonly targetTransform: Transform | null;
  readonly currTransform: Mutable<Transform>;
  /** In design pixels; null until the sticker is measured. */
  readonly size: Mutable<[number, number] | null>;
  /** Its picture cannot be loaded: the game goes on without it. */
  readonly loadFailed: Mutable<boolean>;
  /** Follows the pointer, over the other items. */
  readonly dragging: Mutable<boolean>;
  /** Stops the way to its place, or back. */
  stopGlide: (() => void) | undefined;
  drag: Drag<null> | undefined;
  /** Whether this drag went past the threshold. */
  dragMoved: boolean;
  /** How far this drag went, in pixels. */
  dragMovementPx: readonly [number, number];
}

/** PlayState::new. */
export function createPlayState(game: Game): PlayState {
  return {
    game,
    items: game.base.items.map(({ sticker, kind }) =>
      isInteractive(kind) ? { kind: "Interactive", item: createInteractiveItem(sticker, kind.Interactive) } : { kind: "Static", sticker },
    ),
  };
}

/** InteractiveItem::new. */
export function createInteractiveItem(sticker: GroupsDesignSticker, data: Interactive): InteractiveItem {
  const transform = stickerTransform(sticker);
  return {
    sticker,
    completed: createMutable(false),
    audio: data.audio,
    targetTransform: data.target_transform,
    currTransform: createMutable(transform),
    size: createMutable<[number, number] | null>(null),
    loadFailed: createMutable(false),
    dragging: createMutable(false),
    stopGlide: undefined,
    drag: undefined,
    dragMoved: false,
    dragMovementPx: [0, 0],
  };
}

export function interactiveItems(state: PlayState): InteractiveItem[] {
  return state.items.flatMap((item) => (item.kind === "Interactive" ? [item.item] : []));
}

/** all_interactive_items_have_sizes: reactive; true when there are none. One that cannot be loaded is not waited for. */
export function allInteractiveItemsHaveSizes(state: PlayState): boolean {
  // Every size is read, so each of them wakes the reader.
  return interactiveItems(state).filter((item) => [item.size.signal(), item.loadFailed.signal()].every((value) => value === null || value === false)).length === 0;
}

/** get_hit_source: undefined until the item is measured. */
export function getHitSource(item: InteractiveItem, transform: Transform): StickerHitSource | undefined {
  const size = item.size.get();
  if (size === null) return undefined;
  return { sticker: item.sticker, size, transformOverride: transform, boundsKind: "auto" };
}
