// The state of one row of the sidebar (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/state.rs) and
// which rows are built again when the list of spots changes (sidebar/dom.rs:157-180).
//
// Consumers: ../sidebar.tsx (the rows), sidebar-spot.tsx, actions.ts, the menus in ../jig,
// ../playlist and ../course. Cases: spot.test.ts, asset-spots.test.ts.
import type { AssetEditRoute } from "../../../../../../contract/index";
import { moduleKindAsStr } from "../../../../../../lib/module-kind";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { courseEditRoute, routeModuleId, type SidebarSpot } from "../../state";
import type { Sidebar } from "../state";

export interface SpotState {
  readonly spot: SidebarSpot;
  readonly sidebar: Sidebar;
  readonly index: number;
  /** The number of spots when the row was built. */
  readonly totalLen: number;
  readonly confirmDelete: Mutable<boolean>;
  /** Whether the row has the button that puts an empty spot after it: fixed when the row is built. */
  readonly showAdd: boolean;
}

export function createSpotState(sidebar: Sidebar, spots: readonly SidebarSpot[], index: number, spot: SidebarSpot): SpotState {
  const next = spots[index + 1];
  return {
    spot,
    sidebar,
    index,
    totalLen: spots.length,
    confirmDelete: createMutable(false),
    showAdd: spot.item !== null && (next === undefined || next.item !== null),
  };
}

/**
 * The rows for the spots now. A row is a new object, and so a new menu and a new thumbnail, when its place changed. All
 * rows are new when a spot came or went, also when one replaced another: the rows followed the length of the list,
 * which tells of every insertion and removal, equal or not (futures-signals 0.3.31, signal_vec.rs:1672-1736).
 */
export function rebuildRows(sidebar: Sidebar, previous: readonly SpotState[] | undefined, spots: readonly SidebarSpot[]): readonly SpotState[] {
  const create = (spot: SidebarSpot, index: number): SpotState => createSpotState(sidebar, spots, index, spot);
  const known = new Set(previous?.map((row) => row.spot));
  if (previous?.length !== spots.length || spots.some((spot) => !known.has(spot))) return spots.map(create);
  return spots.map((spot, index) => {
    const row = previous[index];
    return row?.spot === spot ? row : create(spot, index);
  });
}

/** kind_str: "" for everything but a module of a JIG, also for a cover. */
export function spotKind({ spot }: SpotState): string {
  return spot.module === null ? "" : moduleKindAsStr(spot.module.kind);
}

const STR_COVER = "Cover";

/** unit_name: what a row of a course is called; "" for the rows of other assets. */
export function unitName({ sidebar, spot: { item } }: SpotState): string {
  if (sidebar.editor.asset.kind !== "course" || item === null) return "";
  if ("cover" in item) return STR_COVER;
  return "unit" in item ? item.unit.displayName : "";
}

/** Whether a row that can move is not the first after the cover. */
export function canMoveUp({ index, spot }: SpotState): boolean {
  return index > 1 && spot.item !== null;
}

/** Whether a row of a playlist or a course has another item after it. */
export function hasItemAfter({ sidebar, index }: SpotState): boolean {
  return sidebar.editor.spots.get().slice(index + 1).some(({ item }) => item !== null);
}

/** is_last_module, which tells whether the row of a JIG can move down. */
export function canMoveDown({ index, totalLen, spot }: SpotState): boolean {
  return index < totalLen - 2 && spot.module !== null;
}

/** is_selected_signal. A row of a playlist never is; the page of a new unit selects a course's empty row. */
export function isSelected({ sidebar, spot: { item } }: SpotState, route: AssetEditRoute): boolean {
  if (item !== null && "module" in item) return routeModuleId(route) === item.module.id;
  if (sidebar.editor.asset.kind !== "course") return false;
  const page = courseEditRoute(route);
  if (typeof page !== "object") return false;
  if (item !== null && "cover" in item) return "Cover" in page;
  return "Unit" in page && page.Unit === (item !== null && "unit" in item ? item.unit.id : null);
}

export type WindowState = "empty" | "active" | "thumbnail" | "unit";

/** window_state_signal */
export function windowState(state: SpotState, route: AssetEditRoute): WindowState {
  const { item } = state.spot;
  // An empty spot of a course is an empty blue window, not a place to drop on.
  if (item === null) return state.sidebar.editor.asset.kind === "course" ? "unit" : "empty";
  if ("unit" in item) return "unit";
  return "module" in item && isSelected(state, route) ? "active" : "thumbnail";
}

/** The current place of the row's spot in the list, for the drag handle: undefined for the cover and the last empty spot. */
export function movableIndex({ sidebar, spot }: SpotState): number | undefined {
  const spots = sidebar.editor.spots.get();
  const index = spots.indexOf(spot);
  return index > 0 && index < movableEnd(spots) ? index : undefined;
}

/** The empty spot for something dropped beside the windows: the first spot is for the cover only. */
export function emptySpotFor(spots: readonly SidebarSpot[], isCover: boolean): SidebarSpot | undefined {
  const cover = spots[0];
  if (isCover && cover !== undefined && cover.item === null) return cover;
  return spots.slice(1).find(({ item }) => item === null);
}

/** The number of spots without the empty one at the end. */
export function movableEnd(spots: readonly SidebarSpot[]): number {
  const last = spots.at(-1);
  return spots.length - (last !== undefined && last.item === null ? 1 : 0);
}
