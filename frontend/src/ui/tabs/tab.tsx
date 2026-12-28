// One sidebar tab from its state (components/src/tabs/dom.rs). Consumers: the sidebars of every module editor, in the
// `tabs` slot of MenuTabs.
//
// `enabled` false only blocks the pointer; the click listener itself does not look at it
// (dom.rs:14-21, menu-tab-with-title.ts:15-17).
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { emitted, routedMemo } from "../../lib/routed";
import type { HostProps } from "../host";
import { MenuTabWithTitle } from "../menu-tab-with-title/menu-tab-with-title";
import { menuTabKindToString, type MenuTabState } from "./state";

export interface TabProps {
  /** Read once. */
  state: MenuTabState;
  host?: HostProps | undefined;
}

export function Tab(props: TabProps): JSX.Element {
  const active = routedMemo(() => props.state.active());
  return (
    <MenuTabWithTitle
      kind={menuTabKindToString(props.state.kind)}
      disabled={!props.state.enabled}
      small={props.state.sizeable && emitted(active) === false}
      active={emitted(active)}
      host={{ ...props.host, ref: [props.host?.ref, onCapture("click", () => props.state.onClick())] }}
    />
  );
}
