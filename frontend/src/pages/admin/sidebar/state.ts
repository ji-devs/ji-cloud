// The links of the admin sidebar (frontend/apps/crates/entry/admin/src/sidebar/state.rs).
import type { AdminRoute, UserProfile } from "../../../contract/index";
import { adminRouteAllowed } from "../../../lib/routes";

export interface SidebarItem {
  readonly label: string;
  readonly route: AdminRoute;
  readonly locked: boolean;
  readonly selected: boolean;
}

/** The labels of elements/src/entry/admin/sidebar/item.ts, in the order of state.rs:33-71. */
const STR_ITEMS: readonly (readonly [string, AdminRoute])[] = [
  ["Featured jigs", "FeaturedJigs"],
  ["Featured playlists", "FeaturedPlaylists"],
  ["Images", "Images"],
  ["Add image", "ImageAdd"],
  ["Edit images", { ImageSearch: null }],
  ["Image tags", "ImageTags"],
  ["Jig curation", { JigCuration: "Table" }],
  ["Resource curation", { ResourceCuration: "Table" }],
  ["Course curation", { CourseCuration: "Table" }],
  ["Playlist curation", { PlaylistCuration: "Table" }],
  ["Users", { Users: "Table" }],
  ["Schools", { Schools: "Table" }],
  ["Edit categories", "Categories"],
  ["Localization", "Locale"],
  ["Export", "Export"],
  ["Search settings", "SearchSettings"],
  ["AI images", "ImageGeneration"],
  ["Custom Activities", "CustomActivities"],
  ["Visibility", "Visibility"],
  ["Limits", "Limits"],
];

function variantOf(route: AdminRoute): string {
  const name = typeof route === "string" ? route : Object.keys(route).join();
  // The page of one image belongs to the image search (state.rs:117-122).
  return name === "ImageMeta" ? "ImageSearch" : name;
}

export function sidebarItems(route: AdminRoute, profile: UserProfile | null): readonly SidebarItem[] {
  const current = variantOf(route);
  return STR_ITEMS.map(([label, target]) => ({
    label,
    route: target,
    locked: profile === null || !adminRouteAllowed(target, profile.scopes ?? []),
    selected: variantOf(target) === current,
  }));
}
