// The stage while the teacher places the items: all of them faintly in their place, then again to be dragged, then the
// copies that are on an area.
//
// Owns: entry/module/drag-drop/edit/src/base/main/drag/dom.rs.
// Consumers: ../main.tsx. Cases: ../main.test.tsx.
//
// Legacy behavior: drag/dom.rs:16-28 (PB-Q-drag-drop-19): an item that cannot be dragged is drawn twice too, so it is darker.
import type { JSX } from "@solidjs/web";
import { For, untrack, type Accessor } from "solid-js";
import type { ThemeId } from "../../../../../../../contract/index";
import { onCapture, onWindowCapture } from "../../../../../../../lib/listen";
import { createMutable } from "../../../../../../../lib/mutable";
import type { Pair } from "../../../../../../../lib/stage";
import { EDITOR_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import { STICKER_BUTTON_STYLE } from "../../../../../../systems/stickers/render-options";
import { stickerToRaw } from "../../../../../../systems/stickers/state";
import { StickerRaw } from "../../../../../../systems/stickers/stickers-raw";
import { startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import styles from "./drag.module.css";
import { getTargetTransform, isDraggable, type DragItem, type MainDrag } from "./state";

export function MainDragView(props: { readonly state: MainDrag }): JSX.Element {
  const state = untrack(() => props.state);
  const themeId = state.base.themeId.get();
  const view = (item: DragItem, at: Accessor<number>): JSX.Element =>
    isDraggable(item) ? (
      <DraggableItem state={state} themeId={themeId} item={item} at={at} />
    ) : (
      <StickerRaw sticker={stickerToRaw(item.item.sticker)} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} />
    );
  return (
    <span>
      <span class={styles["ghosts"]} data-testid="dragDrop.ghosts">
        <For each={state.items}>{(item) => <StickerRaw sticker={stickerToRaw(item.item.sticker)} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} />}</For>
      </span>
      <For each={state.items}>{view}</For>
      <For each={state.placedItems.signal()}>{view}</For>
    </span>
  );
}

interface DraggableItemProps {
  /** All read once. */
  readonly state: MainDrag;
  readonly themeId: ThemeId;
  readonly item: DragItem;
  /** Its place in its own list, read at the end of a drag. */
  readonly at: Accessor<number>;
}

function DraggableItem(props: DraggableItemProps): JSX.Element {
  const { state, themeId, item, at } = untrack(() => ({ ...props }));
  const size = createMutable<Pair | null>(null);
  const endDrag = (event: PointerEvent): void => {
    if (event.isPrimary) tryEndDrag(state, item, untrack(at), size.get());
  };
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) tryMoveDrag(item, event.clientX, event.clientY);
  });
  onWindowCapture("pointerup", endDrag);
  onWindowCapture("pointercancel", endDrag);
  return (
    <StickerRaw
      sticker={stickerToRaw(item.item.sticker)}
      themeId={themeId}
      embedTags={EDITOR_EMBED_TAGS}
      opts={{
        size,
        transformOverride: getTargetTransform(item).signal,
        mixin: {
          style: STICKER_BUTTON_STYLE,
          ref: onCapture("pointerdown", (event) => {
            if (event.isPrimary) startDrag(item, event.clientX, event.clientY);
          }),
        },
      }}
    />
  );
}
