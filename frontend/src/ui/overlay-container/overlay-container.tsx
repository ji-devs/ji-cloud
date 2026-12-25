// The fixed layer at the top left of the window that overlays are positioned in.
//
// Owns: the element (elements/src/core/overlays/container.ts) and the page-level mount of the overlay registry
// (components/src/overlay/container/dom.rs). Consumers: each app's router and module shell mount it once, without
// children; the module preview header mounts one around its own tooltip, and ui/hebrew-buttons one around the popup of a
// field.
// Cases: ui/overlay/overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { routedOnSettled } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { overlayEntries } from "../overlay/overlay-entries";
import styles from "./overlay-container.module.css";

export interface OverlayContainerProps {
  /** With children, the layer shows only them. Without, it is the page's mount: it shows every OverlayHandle's children. */
  children?: JSX.Element;
  /** Moves the layer into #overlay, or the body when the page has none, once it is mounted. */
  reparent?: boolean | undefined;
  /** A named slot of the caller: host={{ "data-slot": "overlay" }}. */
  host?: HostProps | undefined;
}

/**
 * Makes the layer a shadow host that shows its children through a slot (elements/src/core/overlays/container.ts:44-46).
 *
 * It decides where Tab goes on after an element with the focus was removed from the layer, as a clicked menu line is:
 * Chrome starts at the top of the page and Safari stays on the body. Without it Safari goes to the fields behind the
 * dialog that the line has opened, and what is typed there changes them.
 */
function hostLayer(element: HTMLElement): void {
  if (element.shadowRoot === null) element.attachShadow({ mode: "open" }).append(document.createElement("slot"));
}

export function OverlayContainer(props: OverlayContainerProps): JSX.Element {
  let root: HTMLSpanElement | undefined;
  const isPageMount = !("children" in props);
  routedOnSettled(() => {
    if (props.reparent !== true || root === undefined) return;
    const element = root;
    let parent: Element | null = document.querySelector("#overlay");
    if (parent === null) {
      console.warn("couldn't find #overlay! using document.body");
      parent = document.body;
    }
    parent.appendChild(element);
    return () => element.remove();
  });
  const host = hostAttrs("OverlayContainer", styles["host"], () => props.host);
  return (
    <span {...host} ref={(element) => { root = element; hostLayer(element); }}>
      {isPageMount ? <For each={overlayEntries()}>{(entry) => entry.view()}</For> : props.children}
    </span>
  );
}
