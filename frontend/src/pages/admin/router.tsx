// The admin bundle's pages by URL, beside the sidebar, for those whose scopes allow them
// (frontend/apps/crates/entry/admin/src/{lib,router}.rs).
//
// Consumers: entries/admin. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { AdminJigCurationRoute, AdminPlaylistCurationRoute, AdminResourceCurationRoute, AdminRoute, AdminSchoolsRoute, AdminUsersRoute, UserProfile } from "../../contract/index";
import { api } from "../../lib/api";
import { handleCrash, unwrapSome } from "../../lib/crash";
import { useFirebaseScreenshots } from "../../lib/firebase-sdk";
import { init } from "../../lib/init";
import { createMutable, type Mutable } from "../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../lib/routed";
import { adminRouteAllowed, replaceWith, routeFromUrl, routeToString } from "../../lib/routes";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../ui/overlay-container/overlay-container";
import { PageHeader } from "../../ui/page-header/page-header";
import { PageFailed, PageNotFound } from "../../ui/page-message/page-message";
import { CategoriesPage } from "./categories/categories";
import { CourseCurationPage } from "./course-curation/course-curation";
import { CustomActivitiesPage } from "./custom-activities/custom-activities";
import { ExportPage } from "./export/export";
import { FeaturedAssetsPage } from "./featured-assets/featured-assets";
import { ImageGenerationPage } from "./image-generation/image-generation";
import { ImageTablePage } from "./image-table/image-table";
import { ImageAddPage } from "./images/add/add";
import { ImageMetaPage } from "./images/meta/meta";
import { ImageSearchPage } from "./images/search/search";
import { ImageTagsPage } from "./images/tags/tags";
import { JigCurationPage } from "./jig-curation/jig-curation";
import { LimitsPage } from "./limits/limits";
import { LocalePage } from "./locale/locale";
import { PlaylistCurationPage } from "./playlist-curation/playlist-curation";
import { ResourceCurationPage } from "./resource-curation/resource-curation";
import { SchoolsPage } from "./schools/schools";
import { SearchSettingsPage } from "./search-settings/search-settings";
import { AdminShell } from "./shell";
import { AdminSidebar } from "./sidebar/sidebar";
import { sidebarItems } from "./sidebar/state";
import { createGuardedUrl } from "./unsaved";
import { UsersPage } from "./users/users";
import { VisibilityPage } from "./visibility/visibility";

const STR_NOT_AUTHORIZED = "Not Authorized";
const STR_LOGIN = "Log in";

/** What is known of the visitor: undefined until the answer, null when the server does not know them, "failed" without an answer. */
type Profile = UserProfile | null | "failed" | undefined;

/** What shows instead of a page, or the pages; undefined until the profile is there. */
type View = "NotFound" | "Failed" | "Visitor" | "Pages" | undefined;

/** The first page that the user may open, in place of /admin itself, which has nothing to show. */
const firstPage = (profile: UserProfile): AdminRoute | undefined => sidebarItems("Landing", profile).find((item) => !item.locked)?.route;

const mayOpen = (route: AdminRoute, profile: UserProfile): boolean => (route === "Landing" ? firstPage(profile) !== undefined : adminRouteAllowed(route, profile.scopes ?? []));

/**
 * The pages of the curation, the users and the schools stay from their table to one asset, user or school and back, so that
 * they keep the table's page, order and search. Every other page is a new one for another address.
 */
function keyOf(route: AdminRoute): string {
  const name = typeof route === "string" ? route : Object.keys(route).join();
  return name.endsWith("Curation") || name === "Users" || name === "Schools" ? name : JSON.stringify(route);
}

function pageOf(current: () => AdminRoute): JSX.Element {
  const route = untrack(current);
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
    case "CustomActivities":
      return <CustomActivitiesPage />;
    case "Visibility":
      return <VisibilityPage />;
    case "Limits":
      return <LimitsPage />;
  }
  if ("ImageMeta" in route) return <ImageMetaPage id={route.ImageMeta[0]} isNew={route.ImageMeta[1]} />;
  if ("ImageSearch" in route) return <ImageSearchPage query={route.ImageSearch} />;
  if ("CourseCuration" in route) return <CourseCurationPage />;
  // On the way to another page the last address of this one stays
  let shown: AdminRoute = route;
  const own = (): AdminRoute => {
    const next = current();
    if (keyOf(next) === keyOf(route)) shown = next;
    return shown;
  };
  if ("Users" in route) {
    const users = (): AdminUsersRoute => {
      const next = own();
      return typeof next === "object" && "Users" in next ? next.Users : "Table";
    };
    return <UsersPage route={users()} />;
  }
  if ("JigCuration" in route) {
    const jigs = (): AdminJigCurationRoute => {
      const next = own();
      return typeof next === "object" && "JigCuration" in next ? next.JigCuration : "Table";
    };
    return <JigCurationPage route={jigs()} />;
  }
  if ("ResourceCuration" in route) {
    const resources = (): AdminResourceCurationRoute => {
      const next = own();
      return typeof next === "object" && "ResourceCuration" in next ? next.ResourceCuration : "Table";
    };
    return <ResourceCurationPage route={resources()} />;
  }
  if ("PlaylistCuration" in route) {
    const playlists = (): AdminPlaylistCurationRoute => {
      const next = own();
      return typeof next === "object" && "PlaylistCuration" in next ? next.PlaylistCuration : "Table";
    };
    return <PlaylistCurationPage route={playlists()} />;
  }
  const schools = (): AdminSchoolsRoute => {
    const next = own();
    return typeof next === "object" && "Schools" in next ? next.Schools : "Table";
  };
  return <SchoolsPage route={schools()} />;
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
  const url = createGuardedUrl();
  const route = routedMemo<AdminRoute | null>(() => {
    const shown = routeFromUrl(url());
    return typeof shown === "object" && "Admin" in shown ? shown.Admin : null;
  });
  const user = (): UserProfile | null => {
    const known = profile.signal();
    return typeof known === "object" ? known : null;
  };
  const view = routedMemo<View>(() => {
    const known = profile.signal();
    if (route() === null) return "NotFound";
    if (known === undefined) return undefined;
    if (known === "failed") return "Failed";
    return known === null ? "Visitor" : "Pages";
  });
  const shownRoute = (): AdminRoute => emitted(route) ?? "Landing";
  const key = routedMemo(() => keyOf(route() ?? "Landing"));
  routedEffect(
    () => (route() === "Landing" ? user() : null),
    (landed) => {
      const first = landed === null ? undefined : firstPage(landed);
      if (first !== undefined) replaceWith({ Admin: first });
    },
  );
  return (
    <div>
      <PageHeader />
      <Show when={emitted(view)} keyed>
        {(shown) => {
          if (shown === "NotFound") return <PageNotFound />;
          if (shown === "Failed") return <PageFailed onRetry={load} />;
          if (shown === "Visitor") return <NotAuthorized />;
          return (
            <AdminShell>
              <AdminSidebar route={shownRoute()} profile={user()} />
              <Show when={emitted(key)} keyed>
                {(_key) => {
                  const known = untrack(user);
                  return known !== null && mayOpen(untrack(shownRoute), known) ? pageOf(shownRoute) : <h1>{STR_NOT_AUTHORIZED}</h1>;
                }}
              </Show>
            </AdminShell>
          );
        }}
      </Show>
      <OverlayContainer />
    </div>
  );
}

/** For who is not signed in, or signed in without being known. */
function NotAuthorized(): JSX.Element {
  const login = routeToString({ User: { Login: { redirect: `${window.location.pathname}${window.location.search}`, basic_tried_oauth: false } } });
  return (
    <div style={{ display: "grid", "justify-items": "center", gap: "24px", padding: "48px 16px" }}>
      <h1>{STR_NOT_AUTHORIZED}</h1>
      <ButtonRect color="red" size="regular" href={login}>
        {STR_LOGIN}
      </ButtonRect>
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
