// One featured asset: the handle and buttons that move or delete it, its cover and its name
// (frontend/apps/crates/entry/admin/src/featured_assets/dom.rs:96-190).
// Consumers: featured-assets.tsx. Cases: featured-assets.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Asset } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import type { Reorder } from "../../../lib/reorder";
import { routedOnSettled } from "../../../lib/routed";
import { assetCover, assetDisplayName, assetId } from "../../../ui/asset-card/asset-fields";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { ReorderGrip } from "../../../ui/reorder-grip/reorder-grip";
import { featuredId, moveFeatured, removeFeatured } from "./actions";
import styles from "./featured-row.module.css";
import type { FeaturedState } from "./state";

const STR_MOVE_UP = "Move up";
const STR_MOVE_DOWN = "Move down";
const STR_DELETE = "Delete";

export interface FeaturedRowProps {
  /** This, `asset` and `reorder` are read once. */
  state: FeaturedState;
  asset: Asset;
  reorder: Reorder;
  /** Its place in the list now. */
  index: number;
}

export function FeaturedRow(props: FeaturedRowProps): JSX.Element {
  const { state, asset, reorder } = props;
  const id = featuredId(asset);
  const row = reorder.row(
    () => {
      const index = state.featuredAssets.get().findIndex((featured) => featuredId(featured) === id);
      return index === -1 ? undefined : index;
    },
    () => true,
  );
  let root: HTMLElement | undefined;
  routedOnSettled(() => (root === undefined ? undefined : row.attach(root)));
  const moveUp = (): void => {
    if (props.index > 0) moveFeatured(state, props.index, props.index - 1);
  };
  return (
    <div ref={(element) => { root = element; }} class={styles["row"]}>
      <div class={styles["actions"]}>
        <ReorderGrip row={row} />
        <button type="button" class={styles["action"]} aria-label={STR_MOVE_UP} title={STR_MOVE_UP} disabled={props.index === 0} ref={onCapture("click", moveUp)}>
          <FaIcon icon="fa-solid fa-arrow-up" host={{ "aria-hidden": "true" }} />
        </button>
        <button
          type="button"
          class={styles["action"]}
          aria-label={STR_MOVE_DOWN}
          title={STR_MOVE_DOWN}
          disabled={props.index === state.featuredAssets.signal().length - 1}
          ref={onCapture("click", () => moveFeatured(state, props.index, props.index + 1))}
        >
          <FaIcon icon="fa-solid fa-arrow-down" host={{ "aria-hidden": "true" }} />
        </button>
        <button type="button" class={styles["action"]} aria-label={STR_DELETE} title={STR_DELETE} ref={onCapture("click", () => removeFeatured(state, props.index))}>
          <FaIcon icon="fa-solid fa-trash-can" host={{ "aria-hidden": "true" }} />
        </button>
      </div>
      <ModuleThumbnail assetId={assetId(asset)} module={assetCover(asset)} fallback="Asset" draftOrLive="live" />
      {assetDisplayName(asset)}
    </div>
  );
}
