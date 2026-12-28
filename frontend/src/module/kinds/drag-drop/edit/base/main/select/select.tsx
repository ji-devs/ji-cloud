// The stage while the teacher chooses the items: a click makes an item one that students can drag, and it gets an outline
// with a button to undo that and its audio.
//
// Owns: entry/module/drag-drop/edit/src/base/main/select/dom.rs.
// Consumers: ../main.tsx. Cases: ../main.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { ThemeId } from "../../../../../../../contract/index";
import { onCapture, onWindowCapture } from "../../../../../../../lib/listen";
import { aabbTransformPx, setInvertY } from "../../../../../../../lib/math/bounds";
import { createMutable } from "../../../../../../../lib/mutable";
import { noSelection } from "../../../../../../../lib/no-selection";
import { resizeInfo, type Pair } from "../../../../../../../lib/stage";
import { BoxOutline } from "../../../../../../../ui/box-outline/box-outline";
import { ButtonIcon } from "../../../../../../../ui/button-icon/button-icon";
import { AudioPlayerButton } from "../../../../../../../ui/player-button/player-button";
import { EDITOR_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import { STICKER_BUTTON_STYLE, stickerButtonStyle, type StickerMixin } from "../../../../../../systems/stickers/render-options";
import { stickerToRaw, stickerTransformState } from "../../../../../../systems/stickers/state";
import { StickerRaw } from "../../../../../../systems/stickers/stickers-raw";
import { setDragItemDeselected, setDragItemSelected } from "../../actions";
import type { Interactive } from "../../state";
import { startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import styles from "./select.module.css";
import { isItemSelected, type MainSelect, type SelectItem } from "./state";

interface ItemProps {
  /** All read once. */
  readonly state: MainSelect;
  readonly themeId: ThemeId;
  readonly item: SelectItem;
}

export function MainSelectView(props: { readonly state: MainSelect }): JSX.Element {
  const state = untrack(() => props.state);
  const themeId = state.base.themeId.get();
  return (
    <span>
      <For each={state.items}>
        {(item) => (
          <Show when={item.item.kind.signal()} keyed>
            {(kind) =>
              kind === "Static" ? (
                <StickerRaw sticker={stickerToRaw(item.item.sticker)} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} opts={{ mixin: staticMixin(state, item.index) }} />
              ) : (
                <InteractiveItem state={state} themeId={themeId} item={item} data={kind} />
              )
            }
          </Show>
        )}
      </For>
    </span>
  );
}

/** In the Audio tab an item that cannot be dragged stays as it is. */
function staticMixin({ base }: MainSelect, index: number): StickerMixin {
  return {
    get style(): JSX.CSSProperties {
      return stickerButtonStyle(base.choosesItems.signal());
    },
    ref: onCapture("click", () => {
      if (base.choosesItems.get()) setDragItemSelected(base, index);
    }),
  };
}

function clickMixin(state: MainSelect, index: number): StickerMixin {
  return { style: STICKER_BUTTON_STYLE, ref: onCapture("click", () => setDragItemSelected(state.base, index)) };
}

function InteractiveItem(props: ItemProps & { readonly data: Interactive }): JSX.Element {
  const { state, themeId, item, data } = untrack(() => ({ ...props }));
  const { base } = state;
  const { index } = item;
  const size = createMutable<Pair | null>(null);
  const { transform } = stickerTransformState(item.item.sticker);

  const endDrag = (event: PointerEvent): void => {
    if (event.isPrimary) tryEndDrag(item);
  };
  onWindowCapture("pointerup", endDrag);
  onWindowCapture("pointercancel", endDrag);
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) tryMoveDrag(item, event.clientX, event.clientY);
  });

  const thick = (): boolean => isItemSelected(state, index);
  return (
    <span>
      <StickerRaw sticker={stickerToRaw(item.item.sticker)} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} opts={{ size, transformOverride: transform.signal, mixin: clickMixin(state, index) }} />
      <BoxOutline
        bounds={setInvertY(aabbTransformPx(true, transform.signal(), size.signal(), resizeInfo()), true)}
        topRightHoverOnly
        host={{
          class: { [styles["lineThick"] ?? ""]: thick() },
          "data-linethick": thick() ? "" : undefined,
          "data-testid": "dragDrop.outline",
        }}
        clickArea={{
          class: styles["clickArea"],
          ref: [
            noSelection,
            onCapture("pointerdown", (event) => {
              if (!event.isPrimary) return;
              setDragItemSelected(base, index);
              startDrag(item, event.clientX, event.clientY);
            }),
          ],
        }}
        topRight={{
          children: (
            <ButtonIcon icon="circle-x-blue" host={{ "data-testid": "dragDrop.deselect", ref: onCapture("click", () => setDragItemDeselected(base, index)) }} />
          ),
        }}
        topLeft={{
          children: (
            <Show when={data.audio.signal()} keyed>
              {(audio) => (
                <span data-testid="dragDrop.itemAudio">
                  <AudioPlayerButton audio={audio} />
                </span>
              )}
            </Show>
          ),
        }}
      />
    </span>
  );
}
