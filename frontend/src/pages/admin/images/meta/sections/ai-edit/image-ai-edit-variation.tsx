// One version in the row below the picture: its thumbnail, its name, a lock for the source, and its "⋯" menu
// (render_variation of admin/src/images/meta/sections/ai_edit/dom.rs, the element of the same name in ai-edit-parts.ts). A
// click on the tile, not on its menu, makes the version current. Consumer: ai-edit.tsx. The element's `compare` look had no caller and is not here.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ImageAiVariation } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { hostAttrs } from "../../../../../../ui/host";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../ui/menu-line/menu-line";
import { freshenUrls, refreshUrls, setCurrent } from "./actions";
import styles from "./image-ai-edit-variation.module.css";
import { downloadUrlOf, urlOf, type AiEditState } from "./state";

const STR_MAKE_CURRENT = "Continue from this version";
const STR_DOWNLOAD = "Download PNG";
const STR_REMOVE = "Remove version…";
const STR_SAVED = "saved";
const STR_READ_ONLY = "Read only";
const STR_LOCK = "🔒";

const MENU_ITEM = "aiBoundary.versionMenuItem";

export interface ImageAiEditVariationProps {
  /** Read once. */
  state: AiEditState;
  /** Always the same version, as the last session has it. */
  variation: ImageAiVariation;
  isCurrent: boolean;
}

export function ImageAiEditVariation(props: ImageAiEditVariationProps): JSX.Element {
  const { state } = props;
  const { id } = props.variation;
  // The addresses come anew with every check of the runs; an equal one is not requested again.
  const url = routedMemo(() => urlOf(state, props.variation));
  let menu: MenuKebabHandle | undefined;
  let menuPlace: HTMLElement | undefined;
  const select = (event: MouseEvent): void => {
    const isInMenu = event.target instanceof Node && menuPlace !== undefined && event.target !== menuPlace && menuPlace.contains(event.target);
    if (!isInMenu && state.pending.get() === null) void setCurrent(state, id);
  };
  const root = hostAttrs("ImageAiEditVariation", styles["host"], () => ({ "data-slot": "variations", "data-testid": "aiBoundary.version", ref: onCapture("click", select) }));
  return (
    <span {...root}>
      <div class={[styles["tile"], { [styles["current"] ?? ""]: props.isCurrent }]}>
        <div class={styles["thumb"]}>
          <img data-shadow class={styles["picture"]} src={emitted(url)} draggable="false" onError={() => void refreshUrls(state, id)} />
        </div>
        <div class={styles["meta"]}>
          <span class={styles["label"]}>
            <Show when={props.variation.is_source}><span title={STR_READ_ONLY}>{STR_LOCK}</span></Show>
            {" "}
            {props.variation.label}
            {" "}
            <Show when={props.variation.saved_as_image_id !== null}><span class={styles["saved"]}>{STR_SAVED}</span></Show>
          </span>
          <span ref={(element) => { menuPlace = element; }} onClick={(event) => event.stopPropagation()}>
            <Show when={!props.variation.is_source}>
              <MenuKebab testId="aiBoundary.versionMenu" handle={(api) => { menu = api; }} onOpen={() => void freshenUrls(state)} host={{ "data-slot": "menu" }}>
                <MenuLine
                  customLabel={STR_MAKE_CURRENT}
                  host={{
                    "data-testid": MENU_ITEM,
                    ref: onCapture("click", () => {
                      menu?.setVisible(false);
                      void setCurrent(state, id);
                    }),
                  }}
                />
                <a href={downloadUrlOf(state, props.variation)} target="_blank" rel="noopener" style={{ "text-decoration": "none", color: "inherit" }} ref={onCapture("click", () => menu?.setVisible(false))}>
                  <MenuLine customLabel={STR_DOWNLOAD} host={{ "data-testid": MENU_ITEM }} />
                </a>
                <MenuLine
                  customLabel={STR_REMOVE}
                  host={{
                    "data-testid": MENU_ITEM,
                    ref: onCapture("click", () => {
                      menu?.setVisible(false);
                      state.confirmRemove.set(id);
                    }),
                  }}
                />
              </MenuKebab>
            </Show>
          </span>
        </div>
      </div>
    </span>
  );
}
