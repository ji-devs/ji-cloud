// Shows its children in the page's OverlayContainer for as long as the component is mounted.
//
// Owns: OverlayHandle::lifecycle (components/src/overlay/handle/state.rs:24-36). Consumers: everything that opens a
// tooltip, a popup or a dialog outside its own place in the page.
// Legacy behavior: components/src/overlay/container/state.rs:1-3 (PB-Q-_shared-chrome-53): a page without an
// OverlayContainer drops the children, and a page with two shows them twice.
import type { JSX } from "@solidjs/web";
import { routedOnCleanup } from "../../lib/routed";
import { insertOverlay, removeOverlay } from "./overlay-entries";

export interface OverlayHandleProps {
  /**
   * An element or a control-flow component (<Show>, <For>), written here and not in a variable. It is built once per
   * container, under the container's owner, and nothing reads the expression again: a bare `{text()}` or
   * `{open() ? <A /> : null}` never updates.
   */
  children?: JSX.Element;
}

/** Renders nothing in place. */
export function OverlayHandle(props: OverlayHandleProps): JSX.Element {
  const key = insertOverlay(() => props.children);
  routedOnCleanup(() => removeOverlay(key));
  return null;
}
