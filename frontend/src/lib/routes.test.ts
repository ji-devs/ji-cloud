// Replays every row of contract/wire/fixtures/routes.json (the golden captured from the old build) through
// routeToString and routeFromUrl: to_string of every constructed Route, from_url of every URL (with the URL
// current, as the capture had it), the forms that do not round-trip, and the crash rows in both crash modes
// (debug_log: PanicError; release target: UnwrapJiError for unwrap_ji/expect_ji, PanicError for a panic; the overlay
// comes from the panic mode, which is overlay in tests). Then every row of contract/wire/fixtures/route-queries.json, produced by the real old crates (serde_qs,
// uuid, csv, the query structs and the FromStr of every path segment), through routeFromUrl in both crash modes,
// down to the debug_log console text. Also the current-URL helpers, the admin scopes and the /user/no-auth route.
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wireFixtures, type AdminRoute, type Route, type RouteFromUrl, type RouteQueryForm, type RouteTableConstructed, type RouteTableUrl } from "../contract/index";
import { createUnwrapJi, PanicError, PANIC_MESSAGE_HTML, UNWRAP_JI_MESSAGE, UnwrapJiError } from "./crash";
import {
  adminRouteAllowed,
  getParam,
  getParamIndex,
  isParamBool,
  NO_AUTH_ROUTE,
  redirect,
  routeFromUrl,
  routeToString,
  type RouteEnv,
} from "./routes";

// The typed mirror of fixtures/routes.json; contract/wire/routes.test.ts pins it byte-equal to the golden.
const table: { constructed: RouteTableConstructed[]; urls: RouteTableUrl[]; queryForms: RouteQueryForm[] } = wireFixtures.routeTable;
const ORIGIN = "http://localhost:4211";
const PAGE = '<main id="page"></main>';

type Mode = "debug_log" | "release";
type Outcome =
  | { route: Route; url: string }
  | { crash: string; error: unknown; navigation: string | null };

/** Runs from_url on `path` made current, recording which crash helper ended it and any navigation. */
function run(path: string, mode: Mode): Outcome {
  const family = createUnwrapJi(mode === "debug_log" ? "local" : "release");
  let helper = "panic";
  let navigation: string | null = null;
  const env: RouteEnv = {
    setPathname: (pathname) => {
      navigation = pathname;
    },
    crash: {
      unwrapOkJi: (result) => {
        if (!result.ok) helper = "unwrap_ji";
        return family.unwrapOkJi(result);
      },
      expectOkJi: (result, message) => {
        if (!result.ok) helper = "expect_ji";
        return family.expectOkJi(result, message);
      },
    },
  };
  try {
    const route = routeFromUrl(ORIGIN + path, env);
    return { route, url: routeToString(route) };
  } catch (error) {
    return { crash: helper, error, navigation };
  }
}

function expectOutcome(path: string, expected: RouteFromUrl, mode: Mode): void {
  document.body.innerHTML = PAGE;
  const outcome = run(path, mode);
  if ("route" in expected) {
    expect(outcome).toEqual({ route: expected.route, url: expected.url });
    expect(document.body.innerHTML).toBe(PAGE);
    return;
  }
  expect("crash" in outcome, `expected a crash, got ${JSON.stringify(outcome)}`).toBe(true);
  if (!("crash" in outcome)) return;
  expect(outcome.crash).toBe(expected.crash);
  expect(outcome.navigation).toBe(expected.navigation);
  const error = outcome.error as Error;
  if (expected.crash === "panic") {
    expect(error).toBeInstanceOf(PanicError);
    expect(error.message).toBe(expected.message);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  } else if (mode === "release") {
    // The golden is the release form: expect_throw carries the bare message and leaves the page.
    expect(error).toBeInstanceOf(UnwrapJiError);
    expect(error.message).toBe(expected.message);
    expect(document.body.innerHTML).toBe(PAGE);
  } else {
    // Result::expect appends ": {err:?}" to the same message.
    expect(error).toBeInstanceOf(PanicError);
    expect(error.message.startsWith(`${expected.message}: `)).toBe(true);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  }
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** Two things differ from the golden: a search without a choice has no "?", and of a damaged one the words are kept. */
const SEARCH_PATH = "/home/search?";
const EMPTY_SEARCH = { q: "", language: null, is_rated: null, user_id: null, age_ranges: [], affiliations: [], categories: [] };
/** Of the pages under /user: no default is written, and an address that says nothing sensible opens the page anyway. */
const USER_PAGES: Readonly<Record<string, Route>> = {
  "/user/login": { User: { Login: { redirect: "", basic_tried_oauth: false } } },
  "/user/register": { User: { Register: { login_before_register: false } } },
  "/user/welcome": { User: { Welcome: { subscribed: false } } },
  "/user/continue-registration": { User: { ContinueRegistration: null } },
  "/user/register-oauth": { User: { RegisterOauth: { Google: "" } } },
  "/user/login-oauth": { User: { LoginOauth: { Google: "" } } },
};
/** Addresses that now open the page of another one. So does one with a slash at the end. */
const SAME_PAGE: Readonly<Record<string, string>> = { "/admin/featured-jigs": "/admin/features-jigs", "/kids/%D7%90%D7%91": "/kids/אב" };
const printed = (url: string): string => (url === "/admin/features-jigs" ? "/admin/featured-jigs" : url === SEARCH_PATH ? "/home/search" : url.replace(/^(\/user\/(?:login|register|welcome))\?(?:login_before_register=false|subscribed=false)?$/, "$1"));
function expectedOf({ url, fromUrl }: { readonly url: string; readonly fromUrl: RouteFromUrl }): RouteFromUrl {
  if (!("route" in fromUrl) && url.startsWith(SEARCH_PATH)) return { route: { Home: { Search: EMPTY_SEARCH } }, url: "/home/search" };
  const path = url.split("?")[0] ?? "";
  if (path.startsWith("/user/send-email-confirmation/")) {
    const email = decodeURIComponent(path.slice("/user/send-email-confirmation/".length));
    return { route: { User: { SendEmailConfirmation: email } }, url: `/user/send-email-confirmation/${email}` };
  }
  const route = USER_PAGES[path];
  if (route !== undefined && (!("route" in fromUrl) || (path.endsWith("-oauth") && fromUrl.route !== "NotFound" && JSON.stringify(fromUrl.route) === '{"User":"NoAuth"}'))) return { route, url: path };
  const same = SAME_PAGE[url] ?? (url.endsWith("/") && !url.startsWith("/jig/") ? url.slice(0, -1) : undefined);
  if (same !== undefined && same !== "") {
    const route = routeFromUrl(ORIGIN + same);
    return { route, url: routeToString(route) };
  }
  if (url === "/user/verify-email/a%2Fb") return { route: { User: { VerifyEmail: "a/b" } }, url };
  if ("route" in fromUrl) return { ...fromUrl, url: printed(fromUrl.url) };
  // An address that cannot be read is no page. Only the oldest links still leave the page for their new address.
  return fromUrl.navigation === null ? { route: "NotFound", url: "/404" } : fromUrl;
}

describe("to_string of every constructed Route (fixtures/routes.json constructed)", () => {
  it.each(table.constructed.map((row) => [row.variant, row] as const))("%s", (_variant, row) => {
    expect(routeToString(row.route)).toBe(printed(row.url));
  });
});

describe("from_url of every printed URL, including the forms that do not round-trip", () => {
  for (const mode of ["debug_log", "release"] as const) {
    it.each(table.constructed.map((row) => [row.variant, row] as const))(`${mode}: %s`, (_variant, row) => {
      expectOutcome(row.url, expectedOf(row), mode);
      if ("route" in row.fromUrl && !row.url.includes("-oauth")) {
        expect(JSON.stringify(row.fromUrl.route) === JSON.stringify(row.route)).toBe(row.roundTrips);
      }
    });
  }
});

describe("from_url of every malformed, legacy, debug and edge URL (fixtures/routes.json urls)", () => {
  for (const mode of ["debug_log", "release"] as const) {
    it.each(table.urls.map((row) => [row.url, row] as const))(`${mode}: %s`, (_url, row) => {
      expectOutcome(row.url, expectedOf(row), mode);
    });
  }
});

type QueryKind =
  | "SearchQueryParams"
  | "CommunitySearchQuery"
  | "LoginQuery"
  | "RegisterQuery"
  | "WelcomeParams"
  | "StripeRedirectParams"
  | "OAuthUserProfile"
  | "ImageSearchQuery"
  | "JigPlayerOptions"
  | "PlaylistPlayerOptions"
  | "CoursePlayerOptions"
  | "Id"
  | "i32"
  | "bool"
  | "PlanType"
  | "ModuleKind"
  | "AssetType";
type QueryRow = { kind: QueryKind; url: string; input: string } & ({ ok: unknown } | { err: string });

const queryGolden = JSON.parse(readFileSync(path.resolve(__dirname, "../contract/wire/fixtures/route-queries.json"), "utf8")) as {
  rows: QueryRow[];
};

/** Walks a Route value: a string step is a variant or field name, a number a tuple index. */
function pick(value: unknown, ...steps: (string | number)[]): unknown {
  let at = value;
  for (const step of steps) {
    if (typeof at !== "object" || at === null) throw new Error(`no ${String(step)} in ${JSON.stringify(value)}`);
    at = (at as Record<string | number, unknown>)[step];
  }
  return at;
}

/** Where from_url puts the value parsed for each kind (the URLs are built per kind by the generator). */
const PARSED: Record<QueryKind, (route: Route) => unknown> = {
  SearchQueryParams: (r) => pick(r, "Home", "Search"),
  CommunitySearchQuery: (r) => pick(r, "Community", "Search"),
  LoginQuery: (r) => pick(r, "User", "Login"),
  RegisterQuery: (r) => pick(r, "User", "Register"),
  WelcomeParams: (r) => pick(r, "User", "Welcome"),
  StripeRedirectParams: (r) => pick(r, "User", "Subscribe2", 1),
  OAuthUserProfile: (r) => pick(r, "User", "ContinueRegistration"),
  ImageSearchQuery: (r) => pick(r, "Admin", "ImageSearch"),
  JigPlayerOptions: (r) => pick(r, "Asset", "Play", "Jig", 2),
  PlaylistPlayerOptions: (r) => pick(r, "Asset", "Play", "Playlist", 1),
  CoursePlayerOptions: (r) => pick(r, "Asset", "Play", "Course", 2),
  Id: (r) => pick(r, "Admin", "Users", "User"),
  i32: (r) => pick(r, "Classroom", "Codes", "JigCodeSession", 1),
  bool: (r) => pick(r, "Admin", "ImageMeta", 1),
  PlanType: (r) => pick(r, "User", "SchoolStart", 0),
  ModuleKind: (r) => pick(r, "Module", "Play", 0),
  // AssetType's Debug is the AssetId variant without "Id".
  AssetType: (r) => Object.keys(pick(r, "Module", "Play", 1) as object)[0]?.replace(/Id$/, ""),
};
/** The arms that skip the parse for an empty query (routes.rs:530, 563, 614). */
const OPTIONAL_WHEN_EMPTY = new Set<QueryKind>(["StripeRedirectParams", "OAuthUserProfile", "ImageSearchQuery"]);

describe("from_url against the real crates (fixtures/route-queries.json: serde_qs, uuid, csv, FromStr)", () => {
  it("the golden covers every kind and its URLs are already in WHATWG form", () => {
    expect(new Set(queryGolden.rows.map((row) => row.kind)).size).toBe(Object.keys(PARSED).length);
    for (const row of queryGolden.rows) {
      const url = new URL(ORIGIN + row.url);
      expect(url.pathname + url.search).toBe(row.url);
    }
  });
  for (const mode of ["debug_log", "release"] as const) {
    it.each(queryGolden.rows.map((row) => [row.kind, row.input, row] as const))(`${mode}: %s %s`, (kind, input, row) => {
      document.body.innerHTML = PAGE;
      const outcome = run(row.url, mode);
      if (input === "" && OPTIONAL_WHEN_EMPTY.has(kind)) {
        expect("route" in outcome && PARSED[kind](outcome.route)).toBeNull();
        return;
      }
      // Changed since the golden: old draft links, and codes and ids that are not written as numbers and ids.
      if (input === "draft=true") {
        expect("route" in outcome && PARSED[kind](outcome.route)).toHaveProperty("draft_or_live", "Draft");
        return;
      }
      if (kind === "i32" && /^[+-]/.test(input)) {
        expect(outcome).toHaveProperty("route", "NotFound");
        return;
      }
      if (kind === "Id" && input === "") return;
      if ("ok" in row) {
        expect("route" in outcome, JSON.stringify(outcome)).toBe(true);
        if (!("route" in outcome)) return;
        expect(PARSED[kind](outcome.route)).toEqual(row.ok);
        return;
      }
      if (kind === "SearchQueryParams") {
        expect("route" in outcome && PARSED[kind](outcome.route)).toEqual({ ...EMPTY_SEARCH, q: new URLSearchParams(input).get("q") ?? "" });
        return;
      }
      const opened = USER_PAGES[new URL(ORIGIN + row.url).pathname];
      if (opened !== undefined) {
        expect("route" in outcome && outcome.route).toEqual(opened);
        return;
      }
      expect(outcome).toEqual({ route: "NotFound", url: "/404" });
    });
  }
});

describe("an ordered-sequence index beyond usize (u32 on wasm32, the old target; the native golden cannot show it)", () => {
  it("a[4294967295] parses, a[4294967296] is a ParseInt error and is no page", () => {
    expect(run("/asset/play/playlist/00000000-0000-4000-8000-000000000001?a[4294967295]=1", "release")).toHaveProperty("route");
    expect(run("/asset/play/playlist/00000000-0000-4000-8000-000000000001?a[4294967296]=1", "debug_log")).toEqual({ route: "NotFound", url: "/404" });
  });
});

describe("serde_qs form of the Default query structs (fixtures/routes.json queryForms)", () => {
  const DEFAULT_PLAY = { draft_or_live: "Live", is_student: false } as const;
  const DEFAULT_JIG = {
    ...DEFAULT_PLAY,
    play_token: null,
    players_name: null,
    quota: false,
    direction: null,
    scoring: null,
    drag_assist: null,
  } as const;
  const ID = "00000000-0000-4000-8000-000000000001";
  const ROUTES: Record<string, Route> = {
    "JigPlayerOptions(default)": { Asset: { Play: { Jig: [ID, null, DEFAULT_JIG] } } },
    "PlaylistPlayerOptions(default)": { Asset: { Play: { Playlist: [ID, DEFAULT_PLAY] } } },
    "CoursePlayerOptions(default)": { Asset: { Play: { Course: [ID, null, DEFAULT_PLAY] } } },
  };
  it("every queryForms row is pinned by a constructed row or here", () => {
    for (const form of table.queryForms) {
      const route = ROUTES[form.struct];
      if (route !== undefined) {
        expect(routeToString(route).split("?")[1]).toBe(form.query);
      } else {
        expect(
          table.constructed.some((row) => row.url.endsWith(`?${form.query}`) || (form.query === "" && row.url.endsWith("?"))),
          form.struct,
        ).toBe(true);
      }
    }
  });
});

describe("current-URL parameters (routes.rs:1144-1160)", () => {
  const href = `${ORIGIN}/x?a=true&b=TRUE&n=7&neg=-1&big=4294967296&e=&a=false`;
  it("get_param returns the first value, is_param_bool only exact 'true'", () => {
    expect(getParam("a", href)).toBe("true");
    expect(getParam("missing", href)).toBeNull();
    expect(isParamBool("a", href)).toBe(true);
    expect(isParamBool("b", href)).toBe(false);
  });
  it("get_param_index reads a usize (wasm32) or null", () => {
    expect(getParamIndex("n", href)).toBe(7);
    expect(getParamIndex("neg", href)).toBeNull();
    expect(getParamIndex("big", href)).toBeNull();
    expect(getParamIndex("e", href)).toBeNull();
    expect(getParamIndex("missing", href)).toBeNull();
  });
  it("an unparsable current URL is an unwrap_ji crash", () => {
    const release = createUnwrapJi("release");
    expect(() => getParam("a", "not a url", release)).toThrow(new UnwrapJiError(UNWRAP_JI_MESSAGE));
  });
});

// Written from utils/src/routes.rs:481-489 and 940-950, not from a golden: the capture is older than these variants
// (wire/routes.test.ts, NOT_YET_CAPTURED). To be replaced by rows of routes.json at the next capture.
describe("the ClassMate and KidZone routes (from the source, no golden)", () => {
  const ID = "00000000-0000-4000-8000-00000000000a";
  const ROWS: [string, Route][] = [
    ["/kids/family", { Kids: "Family" }],
    ["/classroom", { Classroom: "Home" }],
    ["/classroom/kidzones", { Classroom: "Classes" }],
    [`/classroom/kidzones/${ID}`, { Classroom: { Class: ID } }],
  ];
  it.each(ROWS)("%s prints and reads back", (url, route) => {
    expect(routeToString(route)).toBe(url);
    for (const mode of ["debug_log", "release"] as const) expectOutcome(url, { route, url }, mode);
  });
  it("a class id is read in every form of a uuid; a malformed one is the list, not a crash", () => {
    const url = `/classroom/kidzones/${ID}`;
    expectOutcome(`/classroom/kidzones/${ID.replaceAll("-", "").toUpperCase()}`, { route: { Classroom: { Class: ID } }, url }, "release");
    for (const id of ["", "x", `${ID}0`]) {
      for (const mode of ["debug_log", "release"] as const) expectOutcome(`/classroom/kidzones/${id}`, { route: { Classroom: "Classes" }, url: "/classroom/kidzones" }, mode);
    }
  });
  it("a slash at the end changes nothing; an unknown address is no route", () => {
    for (const [url, route] of ROWS) expectOutcome(`${url}/`, { route, url }, "release");
    expectOutcome("/classroom/x", { route: "NotFound", url: "/404" }, "release");
  });
});

describe("JigCode::to_string, format!(\"{:06}\") (shared/rust/src/domain/jig/codes.rs:20-24)", () => {
  const session = (code: number): Route => ({ Classroom: { Codes: { JigCodeSession: ["00000000-0000-4000-8000-000000000001", code] } } });
  it("pads to six characters, the sign included", () => {
    expect(routeToString(session(7))).toBe("/classroom/codes/00000000-0000-4000-8000-000000000001/000007/sessions");
    expect(routeToString(session(1234567))).toBe("/classroom/codes/00000000-0000-4000-8000-000000000001/1234567/sessions");
    expect(routeToString(session(-5))).toBe("/classroom/codes/00000000-0000-4000-8000-000000000001/-00005/sessions");
  });
});

describe("redirect and the /user/no-auth route", () => {
  it("redirect loads the route's URL", () => {
    const setHref = vi.fn();
    redirect(NO_AUTH_ROUTE, setHref);
    expect(setHref).toHaveBeenCalledWith("/user/no-auth");
  });
});

describe("AdminRoute::allowed_user_scope (routes.rs:264-288), every variant against every scope", () => {
  const ID = "00000000-0000-4000-8000-00000000000d";
  // [route, allowed with [], [AdminAsset], [ManageImage], [ManageCategory]], written from routes.rs:270-286.
  // Admin allows everything (routes.rs:266-268), checked for every row below.
  const TABLE: [string, AdminRoute, boolean, boolean, boolean, boolean][] = [
    ["Landing", "Landing", true, true, true, true],
    ["FeaturedJigs", "FeaturedJigs", false, false, false, false],
    ["FeaturedPlaylists", "FeaturedPlaylists", false, false, false, false],
    ["Categories", "Categories", false, false, false, true],
    ["Locale", "Locale", false, false, false, false],
    ["JigCuration(Table)", { JigCuration: "Table" }, false, true, false, false],
    ["JigCuration(Jig)", { JigCuration: { Jig: ID } }, false, true, false, false],
    ["ResourceCuration(Table)", { ResourceCuration: "Table" }, false, true, false, false],
    ["ResourceCuration(Resource)", { ResourceCuration: { Resource: ID } }, false, true, false, false],
    ["CourseCuration(Table)", { CourseCuration: "Table" }, false, true, false, false],
    ["CourseCuration(Course)", { CourseCuration: { Course: ID } }, false, true, false, false],
    ["PlaylistCuration(Table)", { PlaylistCuration: "Table" }, false, true, false, false],
    ["PlaylistCuration(Playlist)", { PlaylistCuration: { Playlist: ID } }, false, true, false, false],
    ["Images", "Images", false, true, false, false],
    ["Users(Table)", { Users: "Table" }, false, false, false, false],
    ["Users(User)", { Users: { User: ID } }, false, false, false, false],
    ["Schools(Table)", { Schools: "Table" }, false, false, false, false],
    ["Schools(School)", { Schools: { School: ID } }, false, false, false, false],
    ["ImageSearch(None)", { ImageSearch: null }, false, false, true, false],
    ["ImageAdd", "ImageAdd", false, false, true, false],
    ["ImageTags", "ImageTags", false, false, true, false],
    ["ImageMeta", { ImageMeta: [ID, true] }, false, false, true, false],
    ["Export", "Export", false, false, false, false],
    ["SearchSettings", "SearchSettings", false, false, false, false],
    ["ImageGeneration", "ImageGeneration", false, false, false, false],
    ["CustomActivities", "CustomActivities", false, false, false, false],
    ["Visibility", "Visibility", false, false, false, false],
    ["Limits", "Limits", false, false, false, false],
  ];
  it("the table has every AdminRoute variant", () => {
    const variants = new Set(TABLE.map(([, route]) => (typeof route === "string" ? route : Object.keys(route)[0])));
    expect(variants.size).toBe(22);
  });
  it.each(TABLE)("%s", (_name, route, none, adminAsset, manageImage, manageCategory) => {
    expect(adminRouteAllowed(route, [])).toBe(none);
    expect(adminRouteAllowed(route, ["AdminAsset"])).toBe(adminAsset);
    expect(adminRouteAllowed(route, ["ManageImage"])).toBe(manageImage);
    expect(adminRouteAllowed(route, ["ManageCategory"])).toBe(manageCategory);
    expect(adminRouteAllowed(route, ["Admin"])).toBe(true);
    expect(adminRouteAllowed(route, ["AdminAsset", "ManageImage", "ManageCategory"])).toBe(adminAsset || manageImage || manageCategory);
  });
});

describe("the router URL and navigation (dominator 0.5.31 routing.rs, routes.rs:409-424, 1154-1192)", () => {
  const SEARCH: Route = { Home: { Search: null } };
  type Routes = typeof import("./routes");
  type Crash = typeof import("./crash");
  type Solid = typeof import("solid-js");

  /** A fresh routes module, so the lazily created router URL starts unset, with `path` current. */
  async function load(path: string): Promise<{ routes: Routes; crash: Crash; solid: Solid }> {
    window.history.replaceState(null, "", path);
    vi.resetModules();
    const routes = await import("./routes");
    const crash = await import("./crash");
    const solid = await import("solid-js");
    return { routes, crash, solid };
  }

  beforeEach(() => {
    document.body.innerHTML = PAGE;
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  });

  it("the router URL is location.href at the first read; push_state after it is not seen", async () => {
    const { routes } = await load("/start?page=2&draft=true");
    expect(routes.routerUrl()).toBe(`${window.location.origin}/start?page=2&draft=true`);
    routes.pushState({ Home: "Help" });
    expect(window.location.pathname).toBe("/home/help");
    expect(routes.routerUrl()).toBe(`${window.location.origin}/start?page=2&draft=true`);
    expect(routes.getParam("page")).toBe("2");
    expect(routes.getParamIndex("page")).toBe(2);
    expect(routes.isParamBool("draft")).toBe(true);
  });

  it("a push_state before the first read is seen (the Lazy is created on first use)", async () => {
    const { routes } = await load("/start");
    routes.pushState(SEARCH);
    expect(routes.routerUrl()).toBe(`${window.location.origin}/home/search`);
  });

  it("go_to pushes, updates the router URL at once and its signal after the flush, then scrolls to the top", async () => {
    const { routes, solid } = await load("/start?basic_tried_oauth=false");
    const signal = routes.routerUrlSignal();
    const seen: string[] = [];
    const dispose = solid.createRoot((dispose) => {
      solid.createEffect(
        () => signal(),
        (value) => {
          seen.push(value);
        },
      );
      return dispose;
    });
    solid.flush();
    const length = window.history.length;
    const scrollTo = vi.mocked(window.scrollTo);
    routes.goTo({ User: { Login: { redirect: "", basic_tried_oauth: true } } });
    expect(window.history.length).toBe(length + 1);
    expect(window.location.pathname).toBe("/user/login");
    expect(routes.routerUrl()).toBe(window.location.href);
    expect(routes.isParamBool("basic_tried_oauth")).toBe(true);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    solid.flush();
    expect(seen).toEqual([`${window.location.origin}/start?basic_tried_oauth=false`, window.location.href]);
    dispose();
  });

  it("go_to the current URL scrolls and counts as a repeat, without a step in the history", async () => {
    const { routes, solid } = await load("/home/search");
    const signal = routes.routerUrlSignal();
    let runs = 0;
    const dispose = solid.createRoot((dispose) => {
      solid.createEffect(
        () => signal(),
        () => {
          runs += 1;
        },
      );
      return dispose;
    });
    solid.flush();
    const length = window.history.length;
    routes.goTo(SEARCH);
    solid.flush();
    expect(window.history.length).toBe(length);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(runs).toBe(1);
    expect(routes.routerRepeatSignal()()).toBe(1);
    dispose();
  });

  it("popstate updates the router URL", async () => {
    const { routes } = await load("/start");
    expect(routes.routerUrl()).toBe(`${window.location.origin}/start`);
    window.history.replaceState(null, "", "/back?page=5");
    expect(routes.routerUrl()).toBe(`${window.location.origin}/start`);
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(routes.routerUrl()).toBe(`${window.location.origin}/back?page=5`);
    expect(routes.getParamIndex("page")).toBe(5);
  });

  it("knows whether the visitor came by the browser's Back or by a link", async () => {
    const { routes } = await load("/start");
    expect(routes.cameByBrowserStep()).toBe(false);
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(routes.cameByBrowserStep()).toBe(true);
    routes.goToUrl("/next");
    expect(routes.cameByBrowserStep()).toBe(false);
  });

  /** Makes the next history.pushState calls throw `error`, as a cross-origin URL does. */
  function failPush(error: unknown): void {
    vi.spyOn(window.history, "pushState").mockImplementation(() => {
      throw error;
    });
  }

  it("push_state ignores a failing pushState and leaves the router URL", async () => {
    const { routes } = await load("/start");
    const before = routes.routerUrl();
    failPush(new DOMException("The operation is insecure.", "SecurityError"));
    expect(() => routes.pushState(SEARCH)).not.toThrow();
    expect(window.history.pushState).toHaveBeenCalledTimes(1);
    expect(routes.routerUrl()).toBe(before);
  });

  it("go_to_url with a failing pushState: release rethrows the JS error, local panics with its message", async () => {
    const { routes, crash } = await load("/start");
    const before = routes.routerUrl();
    const foreign = "https://elsewhere.example/x";
    let released: unknown = null;
    try {
      routes.goToUrl(foreign, "release");
    } catch (error) {
      released = error;
    }
    expect(released).toBeInstanceOf(DOMException);
    expect(released).not.toBeInstanceOf(crash.PanicError);
    expect(document.body.innerHTML).toBe(PAGE);
    let panicked: unknown = null;
    try {
      routes.goToUrl(foreign, "local");
    } catch (error) {
      panicked = error;
    }
    // unwrap_js: panic!("{}", e.message()) (dominator 0.5.31 utils.rs:139-147).
    expect(panicked).toBeInstanceOf(crash.PanicError);
    expect(panicked instanceof Error ? panicked.message : null).toBe(released instanceof DOMException ? released.message : "");
    expect(released instanceof DOMException ? released.message : "").not.toBe("");
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(routes.routerUrl()).toBe(before);
  });

  it("go_to_url: a thrown non-Error panics with its JsValue Debug text in the local profile", async () => {
    const { routes, crash } = await load("/start");
    failPush("denied");
    expect(() => routes.goToUrl("/x", "local")).toThrow(new crash.PanicError('JsValue("denied")'));
    failPush(7);
    expect(() => routes.goToUrl("/x", "local")).toThrow(new crash.PanicError("JsValue(7)"));
  });

  it("go_to pushes before it scrolls, and does not scroll when the push fails", async () => {
    const { routes } = await load("/start");
    const order: string[] = [];
    const push = window.history.pushState.bind(window.history);
    vi.spyOn(window.history, "pushState").mockImplementation((data, unused, url) => {
      order.push("push");
      push(data, unused, url);
    });
    vi.mocked(window.scrollTo).mockImplementation(() => {
      order.push("scroll");
    });
    routes.goTo(SEARCH);
    expect(order).toEqual(["push", "scroll"]);
    vi.mocked(window.scrollTo).mockClear();
    failPush(new DOMException("The operation is insecure.", "SecurityError"));
    const other: Route = { Home: "Help" };
    expect(() => routes.goTo(other, "release")).toThrow(DOMException);
    document.body.innerHTML = PAGE;
    expect(() => routes.goTo(other, "local")).toThrow();
    expect(window.scrollTo).toHaveBeenCalledTimes(0);
  });

  it("go_to inside a component body or computation is allowed, as dominator allowed it", async () => {
    const { routes, solid } = await load("/start");
    routes.routerUrl();
    const dispose = solid.createRoot((dispose) => {
      routes.goTo(SEARCH);
      return dispose;
    });
    expect(routes.routerUrl()).toBe(`${window.location.origin}/home/search`);
    dispose();
  });

  /** An <a> with `props`, a child <span> and a bubble listener on the <a> itself; `log` records the order. */
  function anchorWith(props: { href: string; target?: string; ref: (element: HTMLElement) => void }, log: string[]): { anchor: HTMLAnchorElement; child: HTMLSpanElement } {
    const anchor = document.createElement("a");
    anchor.href = props.href;
    if (props.target !== undefined) anchor.target = props.target;
    props.ref(anchor);
    anchor.addEventListener("click", () => log.push(`sibling:${window.location.pathname}`));
    const child = document.createElement("span");
    child.addEventListener("click", (event) => {
      log.push(`child:${window.location.pathname}`);
      event.stopPropagation();
    });
    anchor.append(child);
    document.body.append(anchor);
    return { anchor, child };
  }

  it("link! / on_click_go_to_url!: capture phase, before a child's handler, which cannot stop it; not for a new tab or a link inside", async () => {
    const { routes } = await load("/start");
    const props = routes.linkProps(SEARCH);
    expect({ href: props.href, target: props.target }).toEqual({ href: "/home/search", target: "_top" });
    const log: string[] = [];
    const { anchor, child } = anchorWith(props, log);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    const newTab = new MouseEvent("click", { bubbles: true, ctrlKey: true });
    child.dispatchEvent(newTab);
    const inner = anchor.appendChild(document.createElement("a"));
    inner.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(routes.routerUrl()).toBe(`${window.location.origin}/start`);
    log.length = 0;
    child.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(log).toEqual(["child:/home/search"]);
    expect(routes.routerUrl()).toBe(`${window.location.origin}/home/search`);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    // On the link itself: the capture listener runs before a bubble listener on the same element.
    window.history.replaceState(null, "", "/start");
    const direct = new MouseEvent("click", { bubbles: true, cancelable: true });
    anchor.dispatchEvent(direct);
    expect(direct.defaultPrevented).toBe(true);
    expect(log).toEqual(["child:/home/search", "sibling:/home/search"]);
  });

  it("dominator's link!: the URL as given, no target, go_to_url without the scroll, capture phase", async () => {
    const { routes } = await load("/start");
    const props = routes.urlLinkProps("/asset/studio");
    expect(props.href).toBe("/asset/studio");
    expect("target" in props).toBe(false);
    const log: string[] = [];
    const { child } = anchorWith(props, log);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    child.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(log).toEqual(["child:/asset/studio"]);
    expect(routes.routerUrl()).toBe(`${window.location.origin}/asset/studio`);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});

it("a payment method that Stripe refused opens the page that says so", () => {
  expect(routeFromUrl(ORIGIN + "/user/subscribe-2/individual-pro-annually?setup_intent=seti_1&redirect_status=failed")).toMatchObject({
    User: { Subscribe2: [expect.anything(), { setup_intent: "seti_1", redirect_status: "RequiresPaymentMethod" }, null] },
  });
});
