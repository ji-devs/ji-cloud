// The game: the items that can be dragged onto their places, among the ones that cannot.
//
// Owns: entry/module/drag-drop/play/src/base/game/playing/dom.rs.
// Consumers: ../../base.tsx. Cases: playing.test.tsx.
//
// Legacy behavior: playing/dom.rs:40-99 (PB-Q-drag-drop-09): the items keep the order of the module, so a dragged one goes
// under the items after it.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import { onCapture, onWindowCapture } from "../../../../../../../lib/listen";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import { checkStickersShown } from "../../../../../../systems/stickers/embed/shown-host";
import { PLAYER_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import { stickerButtonStyle, type StickerMixin } from "../../../../../../systems/stickers/render-options";
import { StickerRaw } from "../../../../../../systems/stickers/stickers-raw";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import type { Game } from "../state";
import { evaluate, setTargets, startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import styles from "./playing.module.css";
import { allInteractiveItemsHaveSizes, createPlayState, type InteractiveItem, type PlayState } from "./state";

export function Playing(props: { readonly game: Game }): JSX.Element {
  const state = createPlayState(untrack(() => props.game));
  const { base } = state.game;

  // Legacy behavior: playing/dom.rs:24-31,60-64 (PB-Q-drag-drop-04): the items stay hidden until every one is measured, so
  // one picture that cannot load keeps them all hidden.
  const targetsReady = createMutable(false);
  const haveSizes = routedMemo(() => allInteractiveItemsHaveSizes(state));
  routedEffect(
    () => haveSizes(),
    (ready) => {
      if (!ready) return;
      setTargets(state);
      targetsReady.setNeq(true);
    },
  );

  // Legacy behavior: playing/dom.rs:40-99 (PB-Q-shared-board-508): a sticker that cannot be shown is one crash of the whole view,
  // so no item and no area appears. The backgrounds stay.
  const canShow = routedMemo(() => {
    checkStickersShown(base.items.map((item) => item.sticker));
    return true;
  });

  return (
    <Show when={emitted(canShow)}>
      <span class={styles["playing"]}>
        <TracesShow state={createTracesShowState(base.targetAreas.map((area) => area.trace), { kind: "hidden" })} />
        <For each={state.items}>
          {(item, at) => (
            <Switch>
              <Match when={item.kind === "Static" && item.sticker}>{(sticker) => <StickerRaw sticker={sticker()} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />}</Match>
              <Match when={item.kind === "Interactive" && item.item}>
                {(interactive) => <DraggableItem state={state} itemIndex={at()} item={interactive()} targetsReady={targetsReady} />}
              </Match>
            </Switch>
          )}
        </For>
      </span>
    </Show>
  );
}

interface DraggableItemProps {
  /** All read once. */
  readonly state: PlayState;
  readonly itemIndex: number;
  readonly item: InteractiveItem;
  readonly targetsReady: Mutable<boolean>;
}

function DraggableItem(props: DraggableItemProps): JSX.Element {
  const { state, itemIndex, item, targetsReady } = untrack(() => ({ ...props }));

  const endDrag = (event: PointerEvent): void => {
    if (event.isPrimary && tryEndDrag(item)) evaluate(state, itemIndex, item);
  };
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) tryMoveDrag(item, event.clientX, event.clientY);
  });
  onWindowCapture("pointerup", endDrag);
  onWindowCapture("pointercancel", endDrag);

  const mixin: StickerMixin = {
    get style(): JSX.CSSProperties {
      return { ...stickerButtonStyle(!item.completed.signal()), display: targetsReady.signal() ? "block" : "none" };
    },
    ref: onCapture("pointerdown", (event) => {
      if (event.isPrimary) startDrag(item, event.clientX, event.clientY);
    }),
  };
  return (
    <StickerRaw
      sticker={item.sticker}
      themeId={state.game.base.themeId}
      embedTags={PLAYER_EMBED_TAGS}
      opts={{ size: item.size, transformOverride: item.currTransform.signal, mixin }}
    />
  );
}
