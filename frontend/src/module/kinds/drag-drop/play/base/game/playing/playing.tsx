// The game: the items that can be dragged onto their places, among the ones that cannot.
//
// Owns: entry/module/drag-drop/play/src/base/game/playing/dom.rs.
// Consumers: ../../base.tsx. Cases: playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Switch, untrack } from "solid-js";
import { onCapture, onWindowCapture } from "../../../../../../../lib/listen";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { routedEffect, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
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

  routedOnCleanup(() => {
    state.game.interactiveAudio.set(undefined);
    for (const item of state.items) if (item.kind === "Interactive") item.item.stopGlide?.();
  });

  // The items appear together, once every one is measured or cannot be loaded.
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

  return (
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
  onWindowCapture("pointerup", (event) => {
    // A quick finger can lift further on than its last move.
    if (event.isPrimary) tryMoveDrag(item, event.clientX, event.clientY);
    endDrag(event);
  });
  onWindowCapture("pointercancel", endDrag);

  const mixin: StickerMixin = {
    get style(): JSX.CSSProperties {
      return { ...stickerButtonStyle(!item.completed.signal()), display: targetsReady.signal() ? "block" : "none" };
    },
    ref: onCapture("pointerdown", (event) => {
      if (event.isPrimary) startDrag(state.game, item, event.clientX, event.clientY);
    }),
  };
  return (
    <StickerRaw
      sticker={item.sticker}
      themeId={state.game.base.themeId}
      embedTags={PLAYER_EMBED_TAGS}
      opts={{ size: item.size, transformOverride: item.currTransform.signal, mixin, raised: item.dragging.signal, onLoadFailed: () => item.loadFailed.setNeq(true) }}
    />
  );
}
