// The information button of the sidebar and its popup (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs).
// Consumers: sidebar. Cases: ../jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { unwrapJi } from "../../../../../lib/crash";
import { onCapture } from "../../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../../lib/routed";
import { routeToString } from "../../../../../lib/routes";
import { OverlayContent } from "../../../../../ui/overlay-content/overlay-content";
import { OverlayHandle } from "../../../../../ui/overlay/overlay-handle";
import { JigPlaySidebarAction } from "./jig-play-sidebar-action";
import { SidebarInfoPopup } from "./sidebar-info-popup";
import { postCloseButtonShown, trackAction, type SidebarState } from "./state";

export interface SidebarInfoProps {
  /** Read once. */
  state: SidebarState;
}

export function SidebarInfo(props: SidebarInfoProps): JSX.Element {
  const state = props.state;
  let target: HTMLSpanElement | undefined;
  // Legacy behavior: posted also when there is no page around the player, where the message goes to the player itself,
  // and at first (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:31-44, PB-Q-asset-play-33).
  // Legacy behavior: posted again at every mousedown on the page, which closes the popup also when it is not open
  // (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:31-37,63-65, PB-T070-play-close-shown-repeat).
  routedEffect(
    () => ({ active: state.infoPopupActive.signal() }),
    ({ active }) => postCloseButtonShown(!active),
  );
  routedOnCleanup(() => {
    if (!state.infoPopupActive.get()) postCloseButtonShown(true);
  });
  // A new value each time, so the popup is made again as often as its sources change.
  const popup = routedMemo(() => {
    const jig = state.player.jig.signal();
    if (!state.infoPopupActive.signal() || jig === null) return undefined;
    // Legacy behavior: a JIG without an author crashes the page when its information opens
    // (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:109, PB-Q-asset-play-11).
    const authorHref = routeToString({ Community: { Members: { Member: unwrapJi(jig.authorId) } } });
    return { jig, authorHref };
  });
  return (
    <span ref={(element) => (target = element)} data-slot="actions">
      <span
        style={{ display: "flex" }}
        ref={onCapture("click", () => {
          state.infoPopupActive.set(!state.infoPopupActive.get());
          trackAction(state, "Information Click");
        })}
      >
        <JigPlaySidebarAction kind="info" active={state.infoPopupActive.signal()} />
      </span>
      <OverlayHandle>
        <OverlayContent target={target} contentAnchor="oppositeH" targetAnchor="tr" onClose={() => state.infoPopupActive.set(false)}>
          <span>
            <Show when={emitted(popup)} keyed>
              {({ jig, authorHref }) => <SidebarInfoPopup state={state} jig={jig} authorHref={authorHref} />}
            </Show>
          </span>
        </OverlayContent>
      </OverlayHandle>
    </span>
  );
}
