// The share button of the sidebar (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/share.rs).
// Consumers: sidebar.
import type { JSX } from "@solidjs/web";
import type { JigResponse } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { ShareAsset } from "../../../../../ui/share-asset/share-asset";
import { JigPlaySidebarAction } from "./jig-play-sidebar-action";
import { trackAction, type SidebarState } from "./state";

export interface SidebarShareProps {
  /** Read once. */
  state: SidebarState;
  jig: JigResponse;
}

export function SidebarShare(props: SidebarShareProps): JSX.Element {
  const state = props.state;
  const active = createMutable(false);
  return (
    <ShareAsset
      asset={{ jig: props.jig }}
      onActiveChange={(isActive) => active.set(isActive)}
      anchor={<JigPlaySidebarAction kind="share" active={active.signal()} host={{ ref: onCapture("click", () => trackAction(state, "Share Click")) }} />}
      host={{ "data-slot": "actions" }}
    />
  );
}
