// What a row of the sidebar does (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/{actions,jig/actions}.rs).
//
// Owns: opening, adding, moving and deleting items, and filling an empty spot from the picker. All requests go
// through the sidebar's one loader, so an action aborts the one before it, also half way. What only a playlist or a
// course does is in playlist-actions.ts and course-actions.ts.
// Consumers: sidebar-spot.tsx, ../sidebar.tsx (reorder), the menus in ../jig, ../playlist and ../course.
// Cases: spot.test.ts, asset-spots.test.ts.
import type { Client, LiteModule, ModuleKind } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { panic, unwrapJi, unwrapOkJi } from "../../../../../../lib/crash";
import { newBody } from "../../../../../../lib/module-body/index";
import { moduleKindFromStr } from "../../../../../../lib/module-kind";
import { notice } from "../../../../../../ui/toasts/toasts";
import { goToRouteJig, pushRouteJig, setRouteCourse, setRouteJig, setRoutePlaylist } from "../../actions";
import { createSpot, type SidebarSpot } from "../../state";
import { setHighlight } from "../actions";
import type { Sidebar } from "../state";
import { updateModule } from "../jig/actions";
import { deleteUnit, editUnit, updateUnitIndex } from "./course-actions";
import { savePlaylist, spotFromAssetJson } from "./playlist-actions";
import { createSpotState, emptySpotFor, movableEnd, type SpotState } from "./state";

const STR_COVER_ONLY = "The first spot is for the cover. Drop the activity below it.";

/** The largest index a module or a unit can have: the index of their update requests is a u16. */
const MAX_INDEX = 0xffff;

/** jig_spot_actions::edit: opens the module in the editor frame. */
export function edit(state: SpotState): void {
  const { module } = state.spot;
  if (module === null) return;
  const { editor, collapsed } = state.sidebar;
  setRouteJig(editor, { Module: module.id });
  collapsed.set(true);
  pushRouteJig(editor, { Module: module.id });
}

/**
 * The click on the row.
 * Legacy behavior: only a module and a unit change the URL; after any other row it keeps the page it had
 * (entry/asset/edit/src/edit/sidebar/spot/dom.rs:99-135, PB-Q-asset-edit-14).
 */
export function onSpotClick(state: SpotState): void {
  const { item } = state.spot;
  const { editor } = state.sidebar;
  switch (editor.asset.kind) {
    case "playlist":
      return setRoutePlaylist(editor, item !== null && "cover" in item ? { Cover: item.cover.id } : "Landing");
    case "course":
      if (item === null) return setRouteCourse(editor, { Unit: null });
      return "cover" in item ? setRouteCourse(editor, { Cover: item.cover.id }) : editUnit(state);
    default:
      return item === null ? setRouteJig(editor, "Landing") : edit(state);
  }
}

/** Vec::remove / insert on the list, which panic outside it. */
function spliced(spots: readonly SidebarSpot[], at: number, remove: number, ...insert: SidebarSpot[]): SidebarSpot[] {
  if (at + remove > spots.length) panic(`index (is ${at}) should be < len (is ${spots.length})`);
  return [...spots.slice(0, at), ...insert, ...spots.slice(at + remove)];
}

/** add_empty_module_after */
export function addEmptyModuleAfter(state: SpotState): void {
  const { editor } = state.sidebar;
  editor.spots.set(spliced(editor.spots.get(), state.index + 1, 0, createSpot(null)));
  switch (editor.asset.kind) {
    case "course":
      // The cover is no unit, so the new unit's place among the units is the index of the row before it.
      editor.targetIndex.set(state.index);
      return setRouteCourse(editor, { Unit: null });
    case "playlist":
      return;
    default:
      return setRouteJig(editor, "Landing");
  }
}

/** move_index */
export function moveIndex(state: SpotState, target: "Up" | "Down"): void {
  const index = state.sidebar.editor.spots.get().indexOf(state.spot);
  if (index === -1 || (index === 0 && target === "Up")) return;
  moveTo(state, target === "Up" ? index - 1 : index + 1);
}

/** move_to: the list changes first. The answer of the request is ignored, except a course's: a failure crashes the page. */
export function moveTo(state: SpotState, target: number): void {
  const { sidebar, spot } = state;
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    const spots = editor.spots.get();
    const index = spots.indexOf(spot);
    if (index === -1) return;
    const end = movableEnd(spots);
    if (index === 0 || index >= end || target === 0 || target >= end || index === target) return;
    editor.spots.set(spliced(spliced(spots, index, 1), target, 0, spot));
    const { item } = spot;
    if (item === null) return;
    if (editor.asset.kind === "playlist") await savePlaylist(editor, run, client);
    else if ("module" in item) await run(updateModule(client, item.module.id, { jigId: editor.jigId, body: null, index: target, isComplete: null }));
    else if (editor.asset.kind === "course") await updateUnitIndex(editor, item, target - 1, run, client);
  });
}

/** delete: the row goes first; a failed request crashes the page, except a playlist's, whose answer is ignored. */
export function deleteSpot(state: SpotState): void {
  const { sidebar, spot, index } = state;
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    editor.spots.set(spliced(editor.spots.get(), index, 1));
    const { item } = spot;
    if (editor.asset.kind === "playlist") await savePlaylist(editor, run, client);
    else if (item === null) return;
    else if ("module" in item) unwrapOkJi(await run(client.withAuth("module.Delete", { module_id: item.module.id }, { jigId: editor.jigId })));
    else if (editor.asset.kind === "course") await deleteUnit(editor, item, run, client);
  });
}

/** assign_module_to_empty_spot: undefined when the spot is the cover's and the kind is not. */
async function createModuleForSpot(state: SpotState, kind: ModuleKind, run: Run, client: Client): Promise<LiteModule | undefined> {
  if (state.index === 0 && kind !== "Cover") {
    notice(STR_COVER_ONLY);
    return undefined;
  }
  const { sidebar, index } = state;
  setHighlight(sidebar, null);
  const { jigId } = sidebar.editor;
  const module = unwrapOkJi(await run(client.withAuth("module.Create", {}, { jigId, body: newBody(kind) })));
  if (index > MAX_INDEX) unwrapJi(null);
  unwrapOkJi(await run(updateModule(client, module.id, { jigId, body: null, index, isComplete: null })));
  sidebar.collapsed.set(true);
  goToRouteJig(sidebar.editor, { Module: module.id });
  return module;
}

/** The new spot for what a drop carries; undefined when it carries nothing of use. */
async function spotForDrop(state: SpotState, data: string, run: Run, client: Client): Promise<SidebarSpot | undefined> {
  const kind = moduleKindFromStr(data);
  if (kind === undefined) return spotFromAssetJson(data);
  const module = await createModuleForSpot(state, kind, run, client);
  return module && createSpot(module);
}

/**
 * assign_to_empty_spot: a drop from a picker; `data` is the id string of a module's kind, or a JIG of the playlist
 * picker as JSON. A module is saved before its spot is in the list, a playlist after.
 */
export function assignToEmptySpot(state: SpotState, data: string): void {
  const { sidebar, spot, index } = state;
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    if (spot.item !== null) return;
    const filled = await spotForDrop(state, data, run, client);
    if (filled === undefined) return;
    const next = spliced(editor.spots.get(), index, 1, filled);
    // The spot was the empty one at the end: a new one follows, but not in a course.
    if (next.at(-1)?.item !== null && editor.asset.kind !== "course") next.push(createSpot(null));
    editor.spots.set(next);
    if (editor.asset.kind === "playlist") await savePlaylist(editor, run, client);
  });
}

/** A drop from a picker on the panel, beside its windows. */
export function dropOnPanel(sidebar: Sidebar, data: string): void {
  // The empty rows of a course are not places to drop on.
  if (sidebar.editor.asset.kind === "course") return;
  const spots = sidebar.editor.spots.get();
  const spot = emptySpotFor(spots, moduleKindFromStr(data) === "Cover");
  if (spot !== undefined) assignToEmptySpot(createSpotState(sidebar, spots, spots.indexOf(spot), spot), data);
}
