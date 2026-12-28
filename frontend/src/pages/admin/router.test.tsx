import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type UserScope } from "../../contract/index";
import { goToUrl } from "../../lib/routes";
import { click, component, mount, stubBrowser } from "../../ui/overlay/testing";
import { AdminRouter, startAdmin } from "./router";
import { sidebarItems } from "./sidebar/state";
import { askBeforeLosing } from "./unsaved";
import { Answer, buttonOf, cleanUp, press, settle, startServer, type FakeServer } from "./users/testing";

const firebase = vi.hoisted(() => ({ useFirebaseScreenshots: vi.fn() }));
vi.mock("../../lib/firebase-sdk", () => firebase);
vi.mock("../../ui/page-header/page-header", () => ({ PageHeader: () => <header>header</header> }));
vi.mock("./categories/categories", () => ({ CategoriesPage: () => <b>categories</b> }));
vi.mock("./course-curation/course-curation", () => ({ CourseCurationPage: () => <b>courses</b> }));
vi.mock("./export/export", () => ({ ExportPage: () => <b>export</b> }));
vi.mock("./featured-assets/featured-assets", () => ({ FeaturedAssetsPage: (props: { kind: string }) => <b>{`featured ${props.kind}`}</b> }));
vi.mock("./custom-activities/custom-activities", () => ({ CustomActivitiesPage: () => <b>Custom Activities</b> }));
vi.mock("./image-generation/image-generation", () => ({ ImageGenerationPage: () => <b>AI images</b> }));
vi.mock("./image-table/image-table", () => ({ ImageTablePage: () => <b>images</b> }));
vi.mock("./images/add/add", () => ({ ImageAddPage: () => <b>add image</b> }));
vi.mock("./images/meta/meta", () => ({ ImageMetaPage: (props: { id: string; isNew: boolean }) => <b>{`image ${props.id} ${props.isNew}`}</b> }));
vi.mock("./images/search/search", () => ({ ImageSearchPage: () => <b>search images</b> }));
vi.mock("./images/tags/tags", () => ({ ImageTagsPage: () => <b>tags</b> }));
vi.mock("./jig-curation/jig-curation", () => ({ JigCurationPage: (props: { route: unknown }) => <b>{`jigs ${JSON.stringify(props.route)}`}</b> }));
vi.mock("./locale/locale", () => ({ LocalePage: () => <b>locale</b> }));
vi.mock("./playlist-curation/playlist-curation", () => ({ PlaylistCurationPage: () => <b>playlists</b> }));
vi.mock("./resource-curation/resource-curation", () => ({ ResourceCurationPage: () => <b>resources</b> }));
vi.mock("./schools/schools", () => ({ SchoolsPage: () => <b>schools</b> }));
vi.mock("./search-settings/search-settings", () => ({ SearchSettingsPage: () => <b>settings</b> }));
vi.mock("./users/users", () => ({ UsersPage: () => <b>users</b> }));
vi.mock("./limits/limits", () => ({
  LimitsPage: () => {
    askBeforeLosing(() => hasUnsavedLimits);
    return <b>limits</b>;
  },
}));
vi.mock("./visibility/visibility", () => ({ VisibilityPage: () => <b>visibility</b> }));

const PROFILE = "GET /v1/user/me/profile";
const ID = "00000000-0000-4000-8000-000000000001";

let server: FakeServer;
let isSmallScreen = false;
let hasUnsavedLimits = false;
const page = (): string | undefined => document.querySelector("b, h1")?.textContent;
const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="AdminSidebarItem"]')];
const sidebarButton = (label: string): HTMLElement => {
  const button = document.querySelector<HTMLElement>(`button[aria-label="${label}"]`);
  if (button === null) throw new Error(`no ${label}`);
  return button;
};
const signIn = (...scopes: UserScope[]): void => {
  server.answers[PROFILE] = { ...fixtures.userProfile, scopes };
};
const open = async (url: string): Promise<void> => {
  goToUrl(url);
  mount(() => <AdminRouter />);
  await settle();
};
const go = (url: string): void => {
  goToUrl(url);
  flush();
};

beforeEach(() => {
  stubBrowser();
  isSmallScreen = false;
  hasUnsavedLimits = false;
  vi.stubGlobal("matchMedia", () => ({ matches: isSmallScreen }));
  server = startServer();
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("shows the page of each URL to an admin", async () => {
  signIn("Admin");
  await open("/admin");
  expect([window.location.pathname, page()]).toEqual(["/admin/featured-jigs", "featured Jigs"]);
  const urls = {
    "/admin/features-jigs": "featured Jigs",
    "/admin/featured-playlists": "featured Playlists",
    "/admin/images": "images",
    "/admin/image-add": "add image",
    "/admin/image-search": "search images",
    [`/admin/image-meta/${ID}/true`]: `image ${ID} true`,
    "/admin/image-tags": "tags",
    "/admin/jig-curation": 'jigs "Table"',
    [`/admin/jig-curation/${ID}`]: `jigs {"Jig":"${ID}"}`,
    "/admin/resource-curation": "resources",
    "/admin/course-curation": "courses",
    "/admin/playlist-curation": "playlists",
    "/admin/users": "users",
    "/admin/schools": "schools",
    "/admin/categories": "categories",
    "/admin/locale": "locale",
    "/admin/export": "export",
    "/admin/search-settings": "settings",
    "/admin/image-generation": "AI images",
    "/admin/custom-activities": "Custom Activities",
    "/admin/visibility": "visibility",
    "/admin/limits": "limits",
  };
  const shown = Object.keys(urls).map((url) => {
    go(url);
    return [url, page()];
  });
  expect(shown).toEqual(Object.entries(urls));
});

it("offers another try when the profile could not be asked for", async () => {
  server.answers[PROFILE] = new Answer(500, {});
  await open("/admin/export");
  expect(document.querySelector("h1")?.textContent).toBe("We couldn’t load this page");
  signIn("Admin");
  click(component("ButtonRect"));
  await settle();
  expect(page()).toBe("export");
});

it.each([401, 403])("leads a visitor whom the server answers %i to the login", async (status) => {
  server.answers[PROFILE] = new Answer(status, {});
  await open("/admin/export");
  expect([page(), items()]).toEqual(["Not Authorized", []]);
  expect(component("ButtonRect").querySelector("a")?.getAttribute("href")).toContain("redirect=%2Fadmin%2Fexport");
});

it("opens nothing to a user without a right", async () => {
  signIn();
  await open("/admin");
  expect(page()).toBe("Not Authorized");
  click(items()[0] ?? document.body);
  expect(window.location.pathname).toBe("/admin");
});

it("keeps the page of a table while one of its assets is open", async () => {
  signIn("Admin");
  await open("/admin/jig-curation");
  const table = document.querySelector("b");
  go(`/admin/jig-curation/${ID}`);
  expect([document.querySelector("b") === table, page()]).toEqual([true, `jigs {"Jig":"${ID}"}`]);
  go("/admin/jig-curation");
  expect(page()).toBe('jigs "Table"');
});

it("opens to each scope its own pages", async () => {
  signIn("AdminAsset");
  await open("/admin/jig-curation");
  expect(page()).toBe('jigs "Table"');
  go("/admin/export");
  expect(page()).toBe("Not Authorized");
  const openTo = (...scopes: UserScope[]): string[] => sidebarItems("Landing", { ...fixtures.userProfile, scopes }).flatMap((item) => (item.locked ? [] : item.label));
  expect(openTo("AdminAsset")).toEqual(["Images", "Jig curation", "Resource curation", "Course curation", "Playlist curation"]);
  expect(openTo("ManageImage")).toEqual(["Add image", "Edit images", "Image tags"]);
  expect(openTo("ManageCategory")).toEqual(["Edit categories"]);
});

it("marks the page's item, that of the image search for one image", () => {
  const selected = (route: Parameters<typeof sidebarItems>[0]): string[] => sidebarItems(route, null).flatMap((item) => (item.selected ? item.label : []));
  expect([selected("Landing"), selected({ JigCuration: { Jig: ID } }), selected({ ImageMeta: [ID, false] })]).toEqual([[], ["Jig curation"], ["Edit images"]]);
});

it("goes to a page by its item; the folded sidebar stays folded on the next page", async () => {
  signIn("Admin");
  await open("/admin/export");
  click(sidebarButton("Close the menu"));
  expect([items().length, component("AdminSidebar").textContent]).toEqual([0, ">>"]);
  go("/admin/locale");
  expect([items().length, page()]).toEqual([0, "locale"]);
  click(sidebarButton("Open the menu"));
  expect(items()).toHaveLength(20);
  const schools = items().find((item) => item.textContent.trim() === "Schools");
  if (schools === undefined) throw new Error("no Schools");
  click(schools);
  expect([window.location.pathname, page(), items().length]).toEqual(["/admin/schools", "schools", 20]);
});

it("the sidebar starts folded on a small screen, and folds again for the page that is chosen", async () => {
  isSmallScreen = true;
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  signIn("Admin");
  await open("/admin/export");
  expect([items().length, page()]).toEqual([0, "export"]);
  click(sidebarButton("Open the menu"));
  click(items().find((item) => item.textContent.trim() === "Limits") ?? document.body);
  expect([items().length, page(), scrollTo.mock.calls]).toEqual([0, "limits", [[0, 0]]]);
  hasUnsavedLimits = true;
  document.body.append(Object.assign(document.createElement("div"), { id: "root" }));
  click(sidebarButton("Open the menu"));
  await press(items().find((item) => item.textContent.trim() === "Users"));
  expect([page(), scrollTo.mock.calls.length]).toEqual(["limits", 1]);
  await press(buttonOf("Leave"));
  expect([items().length, page(), scrollTo.mock.calls.length]).toEqual([0, "users", 2]);
});

it("a page with unsaved changes stays until the admin agrees to lose them", async () => {
  signIn("Admin");
  await open("/admin/limits");
  hasUnsavedLimits = true;
  document.body.append(Object.assign(document.createElement("div"), { id: "root" }));
  await press(items().find((item) => item.textContent.trim() === "Users"));
  expect([page(), items().find((item) => item.dataset["selected"] !== undefined)?.textContent.trim()]).toEqual(["limits", "Limits"]);
  await press(buttonOf("Leave"));
  expect([page(), window.location.pathname]).toEqual(["users", "/admin/users"]);
});

it("starts with Firebase, which the pictures of the modules listen to", async () => {
  signIn("Admin");
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await startAdmin();
  expect(firebase.useFirebaseScreenshots).toHaveBeenCalledOnce();
  root.remove();
});
