// The cover of a playlist, resource or course in its curation table
// (frontend/apps/crates/entry/admin/src/playlist_curation/table/dom.rs:94-108).
// Consumers: the playlist, resource and course tables. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { editableAssetId, type EditableAsset } from "../../../lib/editable-asset";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";

export interface CoverCellProps {
  asset: EditableAsset;
}

export function CoverCell(props: CoverCellProps): JSX.Element {
  return (
    <div style={{ display: "grid", "align-items": "start" }}>
      <Show when={props.asset.cover.signal()} keyed>
        {(cover) => <ModuleThumbnail assetId={editableAssetId(props.asset)} module={cover} fallback="Asset" draftOrLive="live" />}
      </Show>
    </div>
  );
}
