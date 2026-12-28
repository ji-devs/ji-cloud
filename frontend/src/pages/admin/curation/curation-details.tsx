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
import { askBeforeLosing, forgetUnsaved } from "../unsaved";
import { contentOf, isUnsaved, navigateTo, saveAndPublish } from "./actions";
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
  /** Read once. */
  asset: A;
  /** The player, or a resource's Open link. */
  sideTop: JSX.Element;
  /** The pictures of the modules; none for a resource, which has no place for them. */
  thumbnails?: { readonly content: JSX.Element } | undefined;
  /** The fields. */
  children: JSX.Element;
}

export function CurationDetails<A extends EditableAsset, O extends string>(props: CurationDetailsProps<A, O>): JSX.Element {
  const { asset } = props;
  const saved = contentOf(asset);
  askBeforeLosing(() => isUnsaved(asset, saved));
  const close = (): void => navigateTo(props.state, null);
  const cancel = (): void => {
    forgetUnsaved();
    close();
  };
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
            <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", cancel) }}>
              {STR_CANCEL}
            </ButtonRect>
            <ButtonRect kind="filled" color="blue" host={{ ref: onCapture("click", () => saveAndPublish(props.state, asset, saved)) }}>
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
        <Rating asset={props.asset} onRate={(rating) => props.asset.rating.set(rating)} />
        <BlockButton asset={props.asset} onToggle={(isBlocked) => props.asset.blocked.set(isBlocked)} />
        <Show when={props.thumbnails}>{(thumbnails) => <div class={styles["thumbnails"]}>{thumbnails().content}</div>}</Show>
      </div>
    </span>
  );
}
