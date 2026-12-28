// The page's overlay registry: what every mounted OverlayContainer shows, in the order the entries were added.
//
// Owns: the ordered list behind OverlayContainer and OverlayHandle (components/src/overlay/container/state.rs:14-17,
// actions.rs:7-29). An entry holds a function that builds its content, not the content: the container builds it under
// its own owner, so an overlay is a descendant of the container, not of the component that asked for it. Its clicks
// do not bubble to that component, and it reads the context of the container's place in the tree.
// Consumers: ui/overlay, ui/overlay-container. Cases: ui/overlay/overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, type Accessor } from "solid-js";

export interface OverlayEntry {
  /** Grows by one per entry of the page (KEY_COUNTER); the list is always in key order, as the BTreeMap was. */
  readonly key: number;
  readonly view: () => JSX.Element;
}

let nextKey = 0;

// Handles are created in component bodies and removed in owner cleanups, both owned scopes.
const [entries, setEntries] = createSignal<readonly OverlayEntry[]>([], { ownedWrite: true });

export const overlayEntries: Accessor<readonly OverlayEntry[]> = entries;

/** OverlayContainer::insert: adds an overlay above the earlier ones and returns its key. */
export function insertOverlay(view: () => JSX.Element): number {
  const key = nextKey++;
  setEntries((list) => [...list, { key, view }]);
  return key;
}

/** OverlayContainer::remove. */
export function removeOverlay(key: number): void {
  setEntries((list) => list.filter((entry) => entry.key !== key));
}
