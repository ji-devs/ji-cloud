// The frame of the details of one asset: Back, Cancel and Save, the fields, and the side with the player, the stars and
// the eye (elements/src/entry/admin/{jig,playlist,resource}-curation/*-details.ts and the parts that the three
// details/dom/mod.rs share).
//
// Consumers: the JIG, playlist and resource details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { navigateTo, saveAndPublish } from "./actions";
import { BlockButton } from "./block-button";
import styles from "./curation-details.module.css";
import { Rating } from "./rating";
import type { CurationState } from "./state";

const STR_GENERAL_SUMMARY = "General Summary";
const STR_BACK = "Back";
const STR_CANCEL = "Cancel";
const STR_SAVE = "Save and republish";

export interface CurationDetailsProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  asset: A;
  /** The player, or a resource's Open link. */
  sideTop: JSX.Element;
  /** The pictures of the modules; none for a resource, which has no place for them. */
  thumbnails?: { readonly content: JSX.Element } | undefined;
  /** The fields. */
  children: JSX.Element;
}

export function CurationDetails<A extends EditableAsset, O extends string>(props: CurationDetailsProps<A, O>): JSX.Element {
  const close = (): void => navigateTo(props.state, null);
  return (
    <span class={styles["host"]} data-component="CurationDetails">
      <div class={styles["heading"]}>
        <div>
          <div class={styles["generalSummary"]}>{STR_GENERAL_SUMMARY}</div>
          <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", close) }}>
            {STR_BACK}
          </ButtonRect>
        </div>
        <div>
          <div class={styles["buttons"]}>
            <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", close) }}>
              {STR_CANCEL}
            </ButtonRect>
            {/* Legacy behavior: nothing checks the fields (jig_curation/details/dom/mod.rs:120-127, PB-Q-admin-curation-43). */}
            <ButtonRect kind="filled" color="blue" host={{ ref: onCapture("click", () => saveAndPublish(props.state, props.asset)) }}>
              {STR_SAVE}
            </ButtonRect>
          </div>
        </div>
      </div>
      <div class={styles["inputContainer"]}>
        <div class={styles["inputs"]}>{props.children}</div>
      </div>
      <div class={styles["rightSide"]}>
        {props.sideTop}
        <Rating asset={props.asset} />
        <BlockButton asset={props.asset} />
        <Show when={props.thumbnails}>{(thumbnails) => <div class={styles["thumbnails"]}>{thumbnails().content}</div>}</Show>
      </div>
      {/* Legacy behavior: the details have a loader that never loads, an empty last item of the grid
          (jig_curation/details/dom/mod.rs:73-76, PB-Q-admin-curation-34). */}
      <WindowLoaderBlock visible={false} />
    </span>
  );
}
