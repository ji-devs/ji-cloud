// The featured JIGs or playlists of the home page: a list to drag assets into, and a search to drag them from
// (frontend/apps/crates/entry/admin/src/featured_assets/dom.rs).
//
// Consumers: pages/admin/router (/admin/features-jigs, /admin/featured-playlists).
// Cases: featured-assets.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { dropZoneRef } from "../../../lib/drag";
import { createMutable } from "../../../lib/mutable";
import { createReorder } from "../../../lib/reorder";
import { routedOnSettled } from "../../../lib/routed";
import { dropOnList, loadFeatured, moveFeatured, search } from "./actions";
import styles from "./featured-assets.module.css";
import { FeaturedRow } from "./featured-row";
import { FeaturedSearch } from "./featured-search";
import { createFeaturedState, STR_KIND, type FeaturedKind } from "./state";

export interface FeaturedAssetsPageProps {
  /** Read once: the router makes a new page for another URL. */
  kind: FeaturedKind;
}

export function FeaturedAssetsPage(props: FeaturedAssetsPageProps): JSX.Element {
  const state = createFeaturedState(props.kind);
  search(state);
  loadFeatured(state);
  // The bar asks for the ages and categories when it is there. It comes a microtask later, still before the page is painted,
  // so that the search and the featured list are asked for first (featured_assets/dom.rs:26-27, utils/src/metadata.rs:74).
  const isSearchThere = createMutable(false);
  queueMicrotask(() => isSearchThere.set(true));
  const reorder = createReorder((from, to) => moveFeatured(state, from, to));
  routedOnSettled(() => reorder.listen());
  // The whole box takes a card, also over its text and rows: the listeners heard what was dispatched inside the box, as
  // they were in the capture phase (dominator 0.5.31 dom.rs, EventOptions::default).
  const zone = dropZoneRef({
    onDragEnter: () => state.isDraggingOverList.set(true),
    onDragLeave: () => state.isDraggingOverList.set(false),
    onDrop: (data) => dropOnList(state, data),
  });
  /** The same as an event of the page (featured_assets/dom.rs, events::CustomDrop). */
  const hearDrop = (element: Element): void => {
    element.addEventListener("custom-drop", (event) => {
      if (event instanceof CustomEvent) dropOnList(state, event.detail);
    }, { capture: true, passive: true });
  };
  return (
    <div class={styles["page"]} data-component="FeaturedAssetsPage">
      <div ref={[zone, hearDrop]} class={styles["list"]} style={{ "border-style": state.isDraggingOverList.signal() ? "dashed" : "solid" }}>
        <h4>{STR_KIND[state.kind].instructions}</h4>
        <For each={state.featuredAssets.signal()}>{(asset, at) => <FeaturedRow state={state} asset={asset} index={at()} reorder={reorder} />}</For>
      </div>
      <Show when={isSearchThere.signal()}>
        <FeaturedSearch state={state} />
      </Show>
    </div>
  );
}
