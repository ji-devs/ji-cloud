// What a row of the sidebar does (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/{actions,jig/actions}.rs).
//
// Owns: opening, adding, moving and deleting items, and filling an empty spot from the picker. All requests go
// through the sidebar's queue, one action after the other. What only a playlist or a
// course does is in playlist-actions.ts and course-actions.ts.
// Consumers: sidebar-spot.tsx, ../sidebar.tsx (reorder), the menus in ../jig, ../playlist and ../course.
// Cases: spot.test.ts, asset-spots.test.ts.
import type { Client, LiteModule, ModuleKind } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { panic, unwrapJi, unwrapOkJi } from "../../../../../../lib/crash";
import { sideEffectStatusCode } from "../../../../../../lib/side-effect-status-code";
import { newBody } from "../../../../../../lib/module-body/index";
import { moduleKindFromStr } from "../../../../../../lib/module-kind";
import { notice, toastOnErr } from "../../../../../../ui/toasts/toasts";
import { loadUnfinishedBuild } from "../../assess-review/requests";
import { goToRoute, goToRouteJig, pushRouteJig, replaceRoute, setRouteJig } from "../../actions";
import { courseEditRoute, createSpot, landingRoute, routeModuleId, type AssetEditState, type SidebarSpot, type SpotItem } from "../../state";
import { setHighlight } from "../actions";
import type { Sidebar } from "../state";
import { updateModule } from "../jig/actions";
import { HIDDEN, STR_HIDDEN } from "../jig/module-cloner";
import { deleteUnit, editUnit, updateUnitIndex } from "./course-actions";
import { savePlaylist, spotFromAssetJson } from "./playlist-actions";
import { createSpotState, emptySpotFor, movableEnd, type SpotState } from "./state";

const STR_BUILDING = "The AI Creator is still building this JIG. You can add activities when it's done.";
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

/** The click on the row: opens what it holds, or for an empty row the page that fills it. */
export function onSpotClick(state: SpotState): void {
  const { item } = state.spot;
  const { editor } = state.sidebar;
  switch (editor.asset.kind) {
    case "playlist":
      return goToRoute(editor, { Playlist: [editor.playlistId, item !== null && "cover" in item ? { Cover: item.cover.id } : "Landing"] });
    case "course":
      if (item === null) return newUnit(editor, itemsBefore(editor.spots.get(), state.index) - 1);
      return "cover" in item ? goToRoute(editor, { Course: [editor.courseId, { Cover: item.cover.id }] }) : editUnit(state);
    default:
      return item === null ? goToRouteJig(editor, "Landing") : edit(state);
  }
}

/** How many items are before a place in the list: the place itself, but for the empty spots, which the server does not know. */
function itemsBefore(spots: readonly SidebarSpot[], index: number): number {
  return spots.slice(0, index).filter(({ item }) => item !== null).length;
}

/** Opens the form of a new unit, which takes the place `index` among the units. */
function newUnit(editor: AssetEditState, index: number): void {
  editor.targetIndex.set(index);
  goToRoute(editor, { Course: [editor.courseId, { Unit: null }] });
}

/** Vec::remove / insert on the list, which panic outside it. */
function spliced(spots: readonly SidebarSpot[], at: number, remove: number, ...insert: SidebarSpot[]): SidebarSpot[] {
  if (at + remove > spots.length) panic(`index (is ${at}) should be < len (is ${spots.length})`);
  return [...spots.slice(0, at), ...insert, ...spots.slice(at + remove)];
}

/** add_empty_module_after */
export function addEmptyModuleAfter(state: SpotState): void {
  const { editor } = state.sidebar;
  const add = (spots: readonly SidebarSpot[]): number => {
    const at = spots.indexOf(state.spot) + 1;
    editor.spots.set(spliced(spots, at, 0, createSpot(null)));
    return at;
  };
  switch (editor.asset.kind) {
    case "course": {
      // One empty row at a time: the form fills one unit. The cover is no unit.
      const at = add(editor.spots.get().filter(({ item }) => item !== null));
      return newUnit(editor, at - 1);
    }
    case "playlist":
      add(editor.spots.get());
      return;
    default:
      add(editor.spots.get());
      return goToRouteJig(editor, "Landing");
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
    const moved = spliced(spliced(spots, index, 1), target, 0, spot);
    editor.spots.set(moved);
    const { item } = spot;
    const place = itemsBefore(moved, target);
    if (item === null) return;
    if (editor.asset.kind === "playlist") await savePlaylist(editor, run, client);
    else if ("module" in item) await run(updateModule(client, item.module.id, { jigId: editor.jigId, body: null, index: place, isComplete: null }));
    else if (editor.asset.kind === "course") await updateUnitIndex(editor, item, place - 1, run, client);
  });
}

/** Whether the page shows what the spot holds, or for an empty one of a course the form that would fill it. */
function isOpen({ route }: AssetEditState, item: SpotItem | null): boolean {
  const page = courseEditRoute(route.get());
  if (typeof page === "object" && "Unit" in page) return page.Unit === (item !== null && "unit" in item ? item.unit.id : null);
  return item !== null && "module" in item && routeModuleId(route.get()) === item.module.id;
}

/** delete: the row goes once the server has deleted the item. If it was open, the editor's first page takes its place. */
export function deleteSpot(state: SpotState): void {
  const { sidebar, spot } = state;
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    const { item } = spot;
    if (item !== null && "module" in item) {
      if (!toastOnErr(await run(client.withAuth("module.Delete", { module_id: item.module.id }, { jigId: editor.jigId }))).ok) return;
    } else if (item !== null && editor.asset.kind === "course") {
      if (!(await deleteUnit(editor, item, run, client))) return;
    }
    editor.spots.update((spots) => spots.filter((other) => other !== spot));
    if (editor.asset.kind === "playlist") await savePlaylist(editor, run, client);
    if (isOpen(editor, item)) replaceRoute(editor, landingRoute(editor));
  });
}

/** assign_module_to_empty_spot: undefined when the spot is the cover's and the kind is not. */
async function createModuleForSpot({ sidebar }: SpotState, index: number, kind: ModuleKind, run: Run, client: Client): Promise<LiteModule | undefined> {
  if (index === 0 && kind !== "Cover") {
    notice(STR_COVER_ONLY);
    return undefined;
  }
  setHighlight(sidebar, null);
  const { jigId, spots } = sidebar.editor;
  const place = itemsBefore(spots.get(), index);
  const { result, status } = await run(client.withAuthStatus("module.Create", {}, { jigId, body: newBody(kind) }));
  // Refused while the AI Creator is building this JIG, which another tab may have started: the build then shows here too.
  if (status === 403 && (await loadUnfinishedBuild(sidebar.editor))) {
    notice(STR_BUILDING);
    return undefined;
  }
  // An admin has hidden it since the picker was drawn.
  if (status === HIDDEN) {
    notice(STR_HIDDEN);
    return undefined;
  }
  await sideEffectStatusCode(status);
  const module = unwrapOkJi(result);
  if (place > MAX_INDEX) unwrapJi(null);
  unwrapOkJi(await run(updateModule(client, module.id, { jigId, body: null, index: place, isComplete: null })));
  sidebar.collapsed.set(true);
  goToRouteJig(sidebar.editor, { Module: module.id });
  return module;
}

/** The new spot for what a drop carries; undefined when it carries nothing of use. */
async function spotForDrop(state: SpotState, index: number, data: string, run: Run, client: Client): Promise<SidebarSpot | undefined> {
  const kind = moduleKindFromStr(data);
  if (kind === undefined) return spotFromAssetJson(data);
  const module = await createModuleForSpot(state, index, kind, run, client);
  return module && createSpot(module);
}

/**
 * assign_to_empty_spot: a drop from a picker; `data` is the id string of a module's kind, or a JIG of the playlist
 * picker as JSON. A module is saved before its spot is in the list, a playlist after.
 */
export function assignToEmptySpot(state: SpotState, data: string): void {
  const { sidebar, spot } = state;
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    // What was dropped or deleted before it is done by now: the spot can have moved, or be gone.
    const index = editor.spots.get().indexOf(spot);
    if (index === -1 || spot.item !== null) return;
    const filled = await spotForDrop(state, index, data, run, client);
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
