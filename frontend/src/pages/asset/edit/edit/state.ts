// The state of the asset editor page, for every type of asset
// (frontend/apps/crates/entry/asset/edit/src/edit/state.rs and the spots of sidebar/state.rs).
//
// Owns: the asset's editable record, the sidebar's list of spots, the route the page shows, the onboarding video, the
// preview popup. Consumers: actions.ts, asset-edit.tsx, sidebar/, jig/, playlist/, course/, publish/, assess-review/, ai-panel/.
// Cases: actions.test.ts, assets.test.ts.
import {
  shouldShowOnboarding,
  STORAGE_KEY_ONBOARDING,
  type AssetEditRoute,
  type AssetId,
  type Client,
  type CourseEditRoute,
  type CourseId,
  type CourseUnit,
  type JigEditRoute,
  type JigId,
  type JigResponse,
  type LiteModule,
  type PlaylistEditRoute,
  type PlaylistId,
  type ResourceId,
  type RouteAssetId,
} from "../../../../contract/index";
import { api } from "../../../../lib/api";
import type { AssetPlayerOptions } from "../../../../lib/asset";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { panic, unwrapOkJi } from "../../../../lib/crash";
import { editableAssetFromId, type EditableAsset, type EditableCourse, type EditableJig } from "../../../../lib/editable-asset/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { getLocalStorage } from "../../../../lib/storage";

/**
 * What a spot of the sidebar holds: a module of a JIG, the cover module of a playlist or a course, a JIG of a
 * playlist, or a unit of a course.
 */
export type SpotItem =
  | { readonly module: LiteModule }
  | { readonly cover: LiteModule }
  | { readonly jig: JigResponse }
  | { readonly unit: CourseUnit };

/** One place of the sidebar: an item, or an empty place to drop one on. Its identity is the place's. */
export interface SidebarSpot {
  readonly item: SpotItem | null;
  /** The module of a JIG's spot; null for every other spot. */
  readonly module: LiteModule | null;
  readonly isIncomplete: Mutable<boolean>;
  /** The game of a wheel, once it is known. */
  readonly game: Mutable<string | undefined>;
}

/** SidebarSpot::new_jig_module; `null` is also SidebarSpot::new_empty. */
export function createSpot(module: LiteModule | null): SidebarSpot {
  return { item: module === null ? null : { module }, module, isIncomplete: createMutable(module !== null && !module.is_complete), game: createMutable<string | undefined>(undefined) };
}

/** new_playlist_cover, new_playlist_item, new_course_cover, new_course_unit: such a spot starts as complete, whatever its module says. */
export function createItemSpot(item: Exclude<SpotItem, { readonly module: LiteModule }>): SidebarSpot {
  return { item, module: null, isIncomplete: createMutable(false), game: createMutable<string | undefined>(undefined) };
}

/** What the page's requests go through; tests pass doubles. */
export interface EditDeps {
  /** For requests that outlive what started them (load_data, the Assess & Review pages). */
  readonly client: Client;
  /** For requests that a newer one of the same loader replaces. */
  readonly createLoader: () => AsyncLoader;
}

export const EDIT_DEPS: EditDeps = { client: api, createLoader: createAsyncLoader };

export interface AssetEditState {
  readonly assetId: AssetId;
  readonly asset: EditableAsset;
  /** unwrap_jig, unwrap_playlist, unwrap_resource, unwrap_course: the id, a crash for an asset of another type. */
  readonly jigId: JigId;
  readonly playlistId: PlaylistId;
  readonly resourceId: ResourceId;
  readonly courseId: CourseId;
  /** as_jig and its match for courses: the record, a crash for an asset of another type. */
  readonly jig: EditableJig;
  readonly course: EditableCourse;
  readonly deps: EditDeps;
  /** The draft has arrived: before that the record is empty, and saving it would empty the draft. */
  readonly isLoaded: Mutable<boolean>;
  /** The items in order; a JIG and a playlist usually have an empty spot at the end. Nothing for a resource. */
  readonly spots: Mutable<readonly SidebarSpot[]>;
  /** Each value is a new object: what follows the route itself, as the sidebar does, also follows the same route set again. */
  readonly route: Mutable<AssetEditRoute>;
  readonly showOnboarding: Mutable<boolean>;
  /** Courses: the place, counted without the cover, that the next created unit takes. */
  readonly targetIndex: Mutable<number | null>;
  /** The options of the open preview popup. */
  readonly playJig: Mutable<AssetPlayerOptions | null>;
  /** Assess & Review: the next settings page opens with the theme picker showing. */
  readonly openThemePicker: Mutable<boolean>;
  /** An AI Creator build of this JIG is not finished: its panel shows, whatever the route is. */
  readonly aiUnfinished: Mutable<boolean>;
  /** Counts the requests of a page to open the sidebar; sidebar.tsx opens it on a change. */
  readonly sidebarRequests: Mutable<number>;
  /** Counts the presses of the preview's Publish; sidebar.tsx does what its own Publish does. */
  readonly publishRequests: Mutable<number>;
  /** The frame of the last opened module editor, the only window whose messages count. */
  moduleFrame: HTMLIFrameElement | null;
}

const PANIC_OTHER_TYPE = "explicit panic";
const PANIC_UNREACHABLE = "internal error: entered unreachable code";

export function createAssetEditState(assetId: AssetId, route: AssetEditRoute, deps: EditDeps = EDIT_DEPS): AssetEditState {
  const storage = unwrapOkJi(getLocalStorage());
  const asset = editableAssetFromId(assetId);
  return {
    assetId,
    asset,
    get jigId() {
      return "jigId" in assetId ? assetId.jigId : panic(PANIC_OTHER_TYPE);
    },
    get playlistId() {
      return "playlistId" in assetId ? assetId.playlistId : panic(PANIC_OTHER_TYPE);
    },
    get resourceId() {
      return "resourceId" in assetId ? assetId.resourceId : panic(PANIC_OTHER_TYPE);
    },
    get courseId() {
      return "courseId" in assetId ? assetId.courseId : panic(PANIC_OTHER_TYPE);
    },
    get jig() {
      return asset.kind === "jig" ? asset : panic(PANIC_UNREACHABLE);
    },
    get course() {
      return asset.kind === "course" ? asset : panic(PANIC_UNREACHABLE);
    },
    deps,
    isLoaded: createMutable(false),
    spots: createMutable<readonly SidebarSpot[]>([]),
    route: createMutable(route),
    showOnboarding: createMutable(shouldShowOnboarding(storage.getItem(STORAGE_KEY_ONBOARDING))),
    targetIndex: createMutable<number | null>(null),
    playJig: createMutable<AssetPlayerOptions | null>(null),
    openThemePicker: createMutable(false),
    aiUnfinished: createMutable(false),
    sidebarRequests: createMutable(0),
    publishRequests: createMutable(0),
    moduleFrame: null,
  };
}

/** open_sidebar: opens the sidebar over the page that is shown ("Ready" and "Done" of the Assess & Review pages). */
export function openSidebar(state: AssetEditState): void {
  state.sidebarRequests.update((requests) => requests + 1);
}

/** The JIG page of a route; undefined for the routes of other assets. */
export function jigEditRoute(route: AssetEditRoute): JigEditRoute | undefined {
  return "Jig" in route ? route.Jig[1] : undefined;
}

export function playlistEditRoute(route: AssetEditRoute): PlaylistEditRoute | undefined {
  return "Playlist" in route ? route.Playlist[1] : undefined;
}

export function courseEditRoute(route: AssetEditRoute): CourseEditRoute | undefined {
  return "Course" in route ? route.Course[1] : undefined;
}

/** The asset whose editor a route opens. */
export function editedAsset(route: AssetEditRoute): RouteAssetId {
  if ("Jig" in route) return { JigId: route.Jig[0] };
  if ("Resource" in route) return { ResourceId: route.Resource[0] };
  if ("Playlist" in route) return { PlaylistId: route.Playlist[0] };
  return { CourseId: route.Course[0] };
}

/** The editor's first page. */
export function landingRoute({ asset }: AssetEditState): AssetEditRoute {
  switch (asset.kind) {
    case "jig":
      return { Jig: [asset.id, "Landing"] };
    case "playlist":
      return { Playlist: [asset.id, "Landing"] };
    case "resource":
      return { Resource: [asset.id, "Landing"] };
    case "course":
      return { Course: [asset.id, "Landing"] };
  }
}

/** The module a route shows in the editor frame. */
export function routeModuleId(route: AssetEditRoute): string | undefined {
  const page = jigEditRoute(route);
  return typeof page === "object" ? page.Module : undefined;
}
