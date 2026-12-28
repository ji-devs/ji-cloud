// What a sticker list tells its module.
//
// Owns: components/src/stickers/callbacks.rs. Consumers: state.ts, the design kinds' bases (saving, the Find Answer
// question field). Cases: actions.test.ts.

/** The VecDiff values that on_index_change is called with. */
export type StickerIndexChange =
  | { readonly kind: "RemoveAt"; readonly index: number }
  | { readonly kind: "Move"; readonly oldIndex: number; readonly newIndex: number };

export interface StickersCallbacks<T> {
  /** After every edit, with the whole list; the module saves here. */
  readonly onChange?: ((stickers: readonly T[]) => void) | undefined;
  /** After onChange, when a sticker was deleted or moved, so that indexes changed. Adding does not call it. */
  readonly onIndexChange?: ((change: StickerIndexChange) => void) | undefined;
}
