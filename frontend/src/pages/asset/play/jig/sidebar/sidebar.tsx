// The sidebar of the JIG player: like, share and information, and the list of the modules
// (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/mod.rs).
//
// Not made: the button for the slot "closer", which the sidebar element never had, so it never showed
// (PB-Q-asset-play-15). Consumers: jig-player. Cases: ../jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { ButtonEmpty } from "../../../../../ui/button-empty/button-empty";
import { canLoadLikedStatus, type JigPlayerState } from "../state";
import { JigPlaySidebar } from "./jig-play-sidebar";
import { JigPlaySidebarAction } from "./jig-play-sidebar-action";
import { SidebarInfo } from "./sidebar-info";
import { SidebarModules } from "./sidebar-modules";
import { SidebarShare } from "./sidebar-share";
import { createSidebarState, loadAges, toggleLike } from "./state";

const STR_CLOSE = "<";

export interface SidebarProps {
  /** Read once. */
  player: JigPlayerState;
}

export function Sidebar(props: SidebarProps): JSX.Element {
  const player = props.player;
  const state = createSidebarState(player);
  loadAges(state);
  return (
    <JigPlaySidebar
      jigName={player.jig.signal()?.jigData.displayName ?? ""}
      open={state.open.signal()}
      close={<ButtonEmpty host={{ "data-slot": "close", ref: onCapture("click", () => state.open.set(false)) }}>{STR_CLOSE}</ButtonEmpty>}
      opener={
        <button
          data-slot="opener"
          ref={onCapture("click", () => {
            state.open.set(true);
            player.env.trackEvent("Jig Play Sidebar Jiggling");
          })}
        />
      }
      actions={
        <>
          <Show when={player.jig.signal()} keyed>
            {(jig) => (
              <Show when={canLoadLikedStatus(jig)}>
                <JigPlaySidebarAction kind="like" active={player.jigLiked.signal() ?? false} host={{ ref: onCapture("click", () => toggleLike(state)) }} />
              </Show>
            )}
          </Show>
          <Show when={player.jig.signal()} keyed>
            {(jig) => (
              // Only a published JIG can be shared.
              <Show when={jig.jigData.draftOrLive === "live"}>
                <SidebarShare state={state} jig={jig} />
              </Show>
            )}
          </Show>
          <SidebarInfo state={state} />
        </>
      }
      modules={
        <Show when={player.jig.signal()} keyed>
          {(jig) => <SidebarModules player={player} modules={jig.jigData.modules} />}
        </Show>
      }
    />
  );
}
