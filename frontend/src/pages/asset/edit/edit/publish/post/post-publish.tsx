// What an author can do with the asset just published: share it, play it, make another
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/post_publish/{dom,state}.rs). Consumer: ../publish.tsx.
// Cases: ../publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset, AssetType } from "../../../../../../contract/index";
import { createCourse, createJig, createPlaylist, createResource, defaultPlayerOptionsFromId, type DialogLimit } from "../../../../../../lib/asset";
import { onCapture } from "../../../../../../lib/listen";
import { redirect } from "../../../../../../lib/routes";
import { AssetCard } from "../../../../../../ui/asset-card/asset-card";
import { dialogLimit } from "../../../../../../ui/paywall-dialog/paywall-dialog";
import { ShareAsset } from "../../../../../../ui/share-asset/share-asset";
import type { AssetEditState } from "../../state";
import { PostPublishAction } from "./post-publish-action";
import { PostPublishPage } from "./post-publish-page";

const STR_ASSESS_REVIEW_BADGE = "ASSESS & REVIEW";
const STR_ASSET_NAME: Readonly<Record<AssetType, string>> = { jig: "JIG", playlist: "Playlist", resource: "Resource", course: "Course" };
/** AssetType::display_name */
const STR_ACTION_NAME: Readonly<Record<AssetType, string>> = { jig: "JIG", playlist: "playlist", resource: "resource", course: "course" };

const CREATE: Readonly<Record<AssetType, (limit: DialogLimit) => void>> = {
  jig: createJig,
  playlist: createPlaylist,
  resource: createResource,
  course: createCourse,
};

export interface PostPublishProps {
  /** Both read once. */
  readonly editor: AssetEditState;
  /** The draft as it is after the publication. */
  readonly asset: Asset;
}

export function PostPublish(props: PostPublishProps): JSX.Element {
  const { editor, asset } = props;
  const { kind } = editor.asset;
  const name = STR_ACTION_NAME[kind];
  // Legacy behavior: the published copy plays with the default options, not with the settings of the page
  // (frontend/apps/crates/entry/asset/edit/src/edit/publish/post_publish/dom.rs:83-86, PB-Q-asset-edit-30).
  const play = (): void => editor.playJig.set(defaultPlayerOptionsFromId(editor.assetId));
  const createAction = (): JSX.Element => (
    <PostPublishAction kind="new" assetDisplayName={name} host={{ "data-slot": "actions", ref: onCapture("click", () => CREATE[kind](dialogLimit)) }} />
  );
  return (
    <PostPublishPage
      host={{ "data-slot": "main", "data-testid": "publish.done" }}
      assetName={STR_ASSET_NAME[kind]}
      assessReview={"jig" in asset && (asset.jig.jigData.assessReview ?? null) !== null}
      card={<AssetCard asset={asset} dense jigBadge={STR_ASSESS_REVIEW_BADGE} host={{ "data-slot": "card" }} />}
      actions={
        <Show
          when={kind !== "resource"}
          fallback={
            <>
              {createAction()}
              <PostPublishAction
                kind="view-others"
                assetDisplayName={name}
                host={{ "data-slot": "actions", ref: onCapture("click", () => redirect({ Asset: "ResourceGallery" })) }}
              />
            </>
          }
        >
          <ShareAsset asset={asset} anchor={<PostPublishAction kind="share" assetDisplayName={name} />} host={{ "data-slot": "actions" }} />
          {createAction()}
          <PostPublishAction kind="play" assetDisplayName={name} host={{ "data-slot": "actions", ref: onCapture("click", play) }} />
        </Show>
      }
    />
  );
}
