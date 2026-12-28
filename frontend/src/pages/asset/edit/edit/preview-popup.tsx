// The preview of the asset's draft in the player, over the editor
// (frontend/apps/crates/entry/asset/edit/src/edit/dom.rs:161-251). Consumer: asset-edit.tsx, once per preview.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AssetPlayerOptions } from "../../../../lib/asset";
import { PlayerPopup } from "../../../../ui/player-popup/player-popup";
import { goToRouteJig } from "./actions";
import { PreviewBar } from "./assess-review/preview-bar";
import type { AssetEditState } from "./state";

export interface PreviewPopupProps {
  /** Both read once. */
  readonly editor: AssetEditState;
  readonly options: AssetPlayerOptions;
}

export function PreviewPopup(props: PreviewPopupProps): JSX.Element {
  const { editor, options } = props;
  const close = (): void => editor.playJig.set(null);
  const { asset } = editor;
  // Read when the preview opens.
  const assessReview = asset.kind === "jig" ? asset.assessReview.get() : null;
  const isAssessReview = assessReview !== null;
  return (
    <>
      <PlayerPopup
        assetId={editor.assetId}
        playerOptions={options}
        onClose={close}
        // The bar sits under the player, not over its controls.
        host={isAssessReview ? { style: { bottom: "64px" } } : undefined}
      />
      <Show when={isAssessReview}>
        <PreviewBar
          isReshuffled={assessReview?.reshuffle_every_play !== false}
          onChangeLook={() => {
            close();
            editor.openThemePicker.set(true);
            goToRouteJig(editor, "AssessReview");
          }}
          onPublish={() => {
            close();
            editor.publishRequests.update((requests) => requests + 1);
          }}
        />
      </Show>
    </>
  );
}
