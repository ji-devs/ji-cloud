// The playlist editor's JIG picker: the search, its pages and the drag that takes a JIG to a sidebar spot
// (frontend/apps/crates/entry/asset/edit/src/edit/playlist/playlist_selection/{state,actions}.rs).
//
// Consumer: playlist-selection.tsx. Cases: playlist-selection.test.tsx.
import type { JigResponse } from "../../../../../../contract/index";
import type { AsyncLoader } from "../../../../../../lib/async-loader";
import { panic } from "../../../../../../lib/crash";
import { Drag } from "../../../../../../lib/drag";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { createSearchSelected, jigSearchQuery, type SearchSelected } from "../../../../../../ui/asset-search-bar/search-selected";
import { jigToDropData } from "../../sidebar/spot/playlist-actions";
import type { AssetEditState } from "../../state";

export interface PlaylistSelectionState {
  readonly selected: SearchSelected;
  readonly loader: AsyncLoader;
  /** The results of all pages so far. */
  readonly results: Mutable<readonly JigResponse[]>;
  readonly nextPage: Mutable<number>;
  /** The words that the shown results are for. */
  readonly activeQuery: Mutable<string>;
  readonly totalJigCount: Mutable<number>;
  /** The card being dragged; each drag is a new object. */
  readonly drag: Mutable<Drag<JigResponse> | null>;
  /** The JIG playing over the page. */
  readonly playJig: Mutable<JigResponse | null>;
}

export function createPlaylistSelection(editor: AssetEditState): PlaylistSelectionState {
  return {
    selected: createSearchSelected(),
    loader: editor.deps.createLoader(),
    results: createMutable<readonly JigResponse[]>([]),
    nextPage: createMutable(0),
    activeQuery: createMutable(""),
    totalJigCount: createMutable(0),
    drag: createMutable<Drag<JigResponse> | null>(null),
    playJig: createMutable<JigResponse | null>(null),
  };
}

/** search: the next page of what is chosen in the bar now, added to the results. */
export function searchMore(state: PlaylistSelectionState): void {
  state.loader.load(async (run, client) => {
    const query = jigSearchQuery(state.selected, state.nextPage.get());
    state.activeQuery.set(state.selected.query.get());
    const answer = await run(client.noAuth("jig.Search", {}, query));
    // Legacy behavior: a failed search crashes the page
    // (frontend/apps/crates/entry/asset/edit/src/edit/playlist/playlist_selection/actions.rs:29, PB-Q-asset-edit-46).
    if (!answer.ok) return panic("not yet implemented");
    state.results.update((results) => [...results, ...answer.value.jigs]);
    state.totalJigCount.set(answer.value.totalJigCount);
    state.nextPage.update((page) => page + 1);
  });
}

/** The bar's own search: from the first page. */
export function searchAnew(state: PlaylistSelectionState): void {
  state.nextPage.set(0);
  state.results.set([]);
  searchMore(state);
}

/** on_pointer_down: `element` is what the pointer is on, which the dragged card keeps under the pointer. */
export function startDrag(state: PlaylistSelectionState, jig: JigResponse, element: Element, x: number, y: number): void {
  state.drag.set(Drag.newAnchorElementResize(x, y, element, true, jig));
}

/** on_pointer_up */
export function drop(state: PlaylistSelectionState, drag: Drag<JigResponse>, x: number, y: number): void {
  drag.triggerDropEvent(x, y, jigToDropData(drag.data));
  state.drag.set(null);
}
