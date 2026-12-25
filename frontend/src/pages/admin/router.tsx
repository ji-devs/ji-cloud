// The admin bundle's pages by URL, beside the sidebar, for those whose scopes allow them
// (frontend/apps/crates/entry/admin/src/{lib,router}.rs).
//
// Consumers: entries/admin. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdminRoute, UserProfile } from "../../contract/index";
import { api } from "../../lib/api";
import { handleCrash, unwrapSome } from "../../lib/crash";
import { useFirebaseScreenshots } from "../../lib/firebase-sdk";
import { init } from "../../lib/init";
import { createMutable, type Mutable } from "../../lib/mutable";
import { emitted, routedMemo } from "../../lib/routed";
import { adminRouteAllowed, routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { PageHeader } from "../../ui/page-header/page-header";
import { PageFailed, PageNotFound } from "../../ui/page-message/page-message";
import { CategoriesPage } from "./categories/categories";
import { CourseCurationPage } from "./course-curation/course-curation";
import { ExportPage } from "./export/export";
import { FeaturedAssetsPage } from "./featured-assets/featured-assets";
import { ImageGenerationPage } from "./image-generation/image-generation";
import { ImageTablePage } from "./image-table/image-table";
import { ImageAddPage } from "./images/add/add";
import { ImageMetaPage } from "./images/meta/meta";
import { ImageSearchPage } from "./images/search/search";
import { ImageTagsPage } from "./images/tags/tags";
import { JigCurationPage } from "./jig-curation/jig-curation";
import { LocalePage } from "./locale/locale";
import { PlaylistCurationPage } from "./playlist-curation/playlist-curation";
import { ResourceCurationPage } from "./resource-curation/resource-curation";
import { SchoolsPage } from "./schools/schools";
import { SearchSettingsPage } from "./search-settings/search-settings";
import { AdminShell } from "./shell";
import { AdminSidebar } from "./sidebar/sidebar";
import { UsersPage } from "./users/users";

const STR_NOT_AUTHORIZED = "Not Authorized";

/** What is known of the visitor: undefined until the answer, null when the server does not know them, "failed" without an answer. */
type Profile = UserProfile | null | "failed" | undefined;

interface AdminView {
  /** undefined until the profile is there. */
  readonly page: { readonly route: AdminRoute; readonly profile: UserProfile | null } | "NotFound" | "Failed" | undefined;
}

function pageOf(route: AdminRoute): JSX.Element {
  switch (route) {
    case "Landing":
      return <span />;
    case "FeaturedJigs":
      return <FeaturedAssetsPage kind="Jigs" />;
    case "FeaturedPlaylists":
      return <FeaturedAssetsPage kind="Playlists" />;
    case "Categories":
      return <CategoriesPage />;
    case "Locale":
      return <LocalePage />;
    case "ImageAdd":
      return <ImageAddPage />;
    case "ImageTags":
      return <ImageTagsPage />;
    case "Images":
      return <ImageTablePage />;
    case "Export":
      return <ExportPage />;
    case "SearchSettings":
      return <SearchSettingsPage />;
    case "ImageGeneration":
      return <ImageGenerationPage />;
  }
  if ("ImageMeta" in route) return <ImageMetaPage id={route.ImageMeta[0]} isNew={route.ImageMeta[1]} />;
  if ("ImageSearch" in route) return <ImageSearchPage query={route.ImageSearch} />;
  if ("Users" in route) return <UsersPage route={route.Users} />;
  if ("JigCuration" in route) return <JigCurationPage route={route.JigCuration} />;
  if ("ResourceCuration" in route) return <ResourceCurationPage route={route.ResourceCuration} />;
  if ("CourseCuration" in route) return <CourseCurationPage route={route.CourseCuration} />;
  if ("PlaylistCuration" in route) return <PlaylistCurationPage route={route.PlaylistCuration} />;
  return <SchoolsPage route={route.Schools} />;
}

async function loadProfile(profile: Mutable<Profile>): Promise<void> {
  const { result, status } = await api.withAuthStatus("user.profile.Get", {});
  if (status === 401 || status === 403) profile.set(null);
  else if (result.ok) profile.set(result.value);
  else profile.set("failed");
}

export function AdminRouter(): JSX.Element {
  const profile = createMutable<Profile>(undefined);
  const load = (): void => {
    profile.set(undefined);
    loadProfile(profile).then(undefined, handleCrash);
  };
  load();
  const url = routerUrlSignal();
  // Boxed: every URL change, and the profile's arrival, mounts all of it again.
  // Legacy behavior: that includes the page header and the sidebar (router.rs:96-108, PB-Q-admin-curation-06).
  const view = routedMemo<AdminView>(() => {
    const route = routeFromUrl(url());
    const user = profile.signal();
    if (typeof route !== "object" || !("Admin" in route)) return { page: "NotFound" };
    if (user === undefined) return { page: undefined };
    return { page: user === "failed" ? "Failed" : { route: route.Admin, profile: user } };
  });
  return (
    <div>
      <Show when={emitted(view)} keyed>
        {(shown) => (
          <>
            <PageHeader />
            <Show when={shown.page} keyed>
              {(page) => {
                if (page === "NotFound") return <PageNotFound />;
                if (page === "Failed") return <PageFailed onRetry={load} />;
                const { route, profile: user } = page;
                return (
                  <AdminShell>
                    <AdminSidebar route={route} profile={user} />
                    {user !== null && adminRouteAllowed(route, user.scopes ?? []) ? pageOf(route) : <h1>{STR_NOT_AUTHORIZED}</h1>}
                  </AdminShell>
                );
              }}
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startAdmin(): Promise<void> {
  loadFontAwesome();
  useFirebaseScreenshots();
  await init();
  render(
    () => (
      <CrashBoundary>
        <AdminRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
