// The details of one JIG (frontend/apps/crates/entry/admin/src/jig_curation/details/dom/mod.rs).
// Consumers: jig-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { callScreenshotService } from "../../../lib/screenshot";
import type { LiteModule } from "../../../contract/index";
import { handleCrash } from "../../../lib/crash";
import type { EditableJig } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { error, success } from "../../../ui/toasts/toasts";
import { CommonFields } from "../curation/common-fields";
import { CurationDetails } from "../curation/curation-details";
import { PlayerBox } from "../curation/player-box";
import styles from "./jig-details.module.css";
import type { JigCurationState } from "./state";

const STR_NAME = "JIG name";
const STR_DESCRIPTION = "JIG teacher's description";
const STR_REGENERATE = "Regenerate thumbnail";
const STR_REGENERATED = "A new thumbnail is being made. It appears here in about a minute.";
const STR_NOT_REGENERATED = "The thumbnail couldn’t be made. Please try again.";

export interface JigDetailsProps {
  state: JigCurationState;
  /** Read once. */
  jig: EditableJig;
}

export function JigDetails(props: JigDetailsProps): JSX.Element {
  const { jig } = props;
  const assetId = { jigId: jig.id };
  const regenerate = async ({ id, kind }: LiteModule): Promise<void> => {
    if (await callScreenshotService(assetId, id, kind, "live")) success(STR_REGENERATED);
    else error(STR_NOT_REGENERATED);
  };
  const thumbnails = (): JSX.Element => (
    <For each={jig.modules.signal()}>
      {(module) => (
        <div class={styles["thumbnail"]}>
          <ModuleThumbnail assetId={assetId} module={module} fallback="Asset" draftOrLive="live" live />
          <FaButton
            icon="fa-solid fa-rotate-right"
            host={{ title: STR_REGENERATE, class: styles["regenerate"], ref: onCapture("click", () => void regenerate(module).then(undefined, handleCrash)) }}
          />
        </div>
      )}
    </For>
  );
  return (
    <CurationDetails
      state={props.state}
      asset={jig}
      sideTop={
        <PlayerBox
          assetId={assetId}
          cover={(host) => <ModuleThumbnail assetId={assetId} module={jig.modules.get()[0]} fallback="Asset" draftOrLive="live" host={host} />}
        />
      }
      thumbnails={{ content: thumbnails() }}
    >
      <CommonFields state={props.state} asset={jig} nameLabel={STR_NAME} descriptionLabel={STR_DESCRIPTION} requiresSignature={jig.requiresSignature} />
    </CurationDetails>
  );
}
