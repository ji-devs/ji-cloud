// Fixture tests of the Route table: the typed table is the golden in both directions, every variant of every enum
// of utils/src/routes.rs appears, and the table is consistent with itself (round trips and crash rows). The
// to_string / from_url implementation is lib/routes; its tests replay this table. Runs under node --test and vitest.
// The typed table is a literal of the golden, so the two "both ways" tests pin that they stay equal; the check that
// every row fits the hand-written Route types is tsc on fixtures/routes.ts.
import assert from "node:assert/strict";
import * as typed from "./fixtures/routes.ts";
import type { Route, RouteQueryForm, RouteTableConstructed, RouteTableUrl } from "./routes.ts";
import { readFixture, readFixtureText, test } from "./testing.ts";

type Table = { constructed: RouteTableConstructed[]; urls: RouteTableUrl[]; queryForms: RouteQueryForm[] };
const golden = readFixture("routes.json") as Table;

test("typed table -> JSON bytes equal the golden", () => {
  const text = readFixtureText("routes.json");
  for (const key of ["constructed", "urls", "queryForms"] as const) {
    assert.equal(JSON.stringify(typed[key]), JSON.stringify(golden[key]), key);
  }
  assert.ok(text.includes('"constructed"'));
});

test("golden -> parse -> the typed table", () => {
  assert.deepStrictEqual(golden.constructed, typed.constructed);
  assert.deepStrictEqual(golden.urls, typed.urls);
  assert.deepStrictEqual(golden.queryForms, typed.queryForms);
});

// Which enum the content of a variant belongs to ([index, enum] for a tuple variant), from routes.rs.
const CHILD: Record<string, Record<string, string | [number, string]>> = {
  Route: { Community: "CommunityRoute", User: "UserRoute", Kids: "KidsRoute", Classroom: "ClassroomRoute", Admin: "AdminRoute", Home: "HomeRoute", Asset: "AssetRoute", Module: "ModuleRoute", Dev: "DevRoute" },
  HomeRoute: { Pricing: "HomePricingRoute", Plan: "HomePlanRoute" },
  UserRoute: { RegisterOauth: "OauthData", LoginOauth: "OauthData" },
  CommunityRoute: { Members: "CommunityMembersRoute", Circles: "CommunityCirclesRoute" },
  ClassroomRoute: { Codes: "ClassroomCodesRoute" },
  AdminRoute: { JigCuration: "AdminJigCurationRoute", ResourceCuration: "AdminResourceCurationRoute", CourseCuration: "AdminCourseCurationRoute", PlaylistCuration: "AdminPlaylistCurationRoute", Schools: "AdminSchoolsRoute", Users: "AdminUsersRoute" },
  AssetRoute: { Edit: "AssetEditRoute", Play: "AssetPlayRoute", AiCreator: "AiCreatorRoute" },
  AssetEditRoute: { Jig: [1, "JigEditRoute"], Resource: [1, "ResourceEditRoute"], Playlist: [1, "PlaylistEditRoute"], Course: [1, "CourseEditRoute"] },
};
// Every variant of every enum of frontend/apps/crates/utils/src/routes.rs, with the line of the enum.
const VARIANTS: Record<string, [line: number, variants: string[]]> = {
  Route: [34, ["NotFound", "Community", "User", "Kids", "Classroom", "Admin", "Home", "Asset", "Module", "Dev"]],
  HomeRoute: [48, ["Home", "Search", "Help", "Pricing", "Plan"]],
  HomePricingRoute: [57, ["Individual", "Schools"]],
  HomePlanRoute: [64, ["Basic", "Pro", "School"]],
  SetupIntentStatus: [125, ["Succeeded", "Processing", "RequiresPaymentMethod"]],
  UserRoute: [134, ["NoAuth", "Settings", "Likes", "RegisterOauth", "LoginOauth", "Login", "Register", "ContinueRegistration", "SendEmailConfirmation", "VerifyEmail", "PasswordReset", "SchoolStart", "SchoolEnd", "Subscribe1", "Subscribe2", "Welcome"]],
  CommunityRoute: [158, ["Landing", "Search", "Members", "Circles", "Courses"]],
  CommunityMembersRoute: [174, ["List", "Member"]],
  CommunityCirclesRoute: [180, ["List", "Circle"]],
  KidsRoute: [186, ["StudentCode", "Family"]],
  ClassroomRoute: [193, ["Home", "Classes", "Class", "Codes"]],
  ClassroomCodesRoute: [204, ["Jigs", "JigCodes", "JigCodeSession"]],
  AdminRoute: [211, ["Landing", "FeaturedJigs", "FeaturedPlaylists", "Categories", "Locale", "JigCuration", "ResourceCuration", "CourseCuration", "PlaylistCuration", "Schools", "Images", "Users", "ImageSearch", "ImageAdd", "ImageTags", "ImageMeta", "Export", "SearchSettings", "ImageGeneration", "CustomActivities", "Visibility", "Limits"]],
  AdminCourseCurationRoute: [304, ["Table", "Course"]],
  AdminPlaylistCurationRoute: [310, ["Table", "Playlist"]],
  AdminJigCurationRoute: [316, ["Table", "Jig"]],
  AdminUsersRoute: [322, ["Table", "User"]],
  AdminResourceCurationRoute: [328, ["Table", "Resource"]],
  AdminSchoolsRoute: [334, ["Table", "School"]],
  AssetRoute: [340, ["Studio", "JigGallery", "AiGallery", "PlaylistGallery", "ResourceGallery", "CourseGallery", "Edit", "Play", "AiCreator"]],
  AiCreatorRoute: [356, ["Landing", "Job", "Debug"]],
  AssetEditRoute: [366, ["Jig", "Resource", "Playlist", "Course"]],
  JigEditRoute: [374, ["Landing", "Module", "Publish", "AiCreator", "QuestionBank", "AssessReview"]],
  ResourceEditRoute: [387, ["Landing", "Cover"]],
  PlaylistEditRoute: [393, ["Landing", "Cover", "Publish"]],
  CourseEditRoute: [400, ["Landing", "Unit", "Cover", "Publish"]],
  AssetPlayRoute: [408, ["Jig", "Playlist", "Course"]],
  ModuleRoute: [415, ["Edit", "Play"]],
  DevRoute: [421, ["Showcase", "Scratch"]],
  OauthData: [427, ["Google"]],
};

// Variants added to routes.rs after the golden was captured, so it has no row for them. routes.json is only written
// by a capture from the old build; lib/routes.test.ts checks these against the source until then. The test below
// wants exactly this list to be missing: a capture that adds the rows fails it until the entries are removed here.
const NOT_YET_CAPTURED = ["KidsRoute::Family", "ClassroomRoute::Home", "ClassroomRoute::Classes", "ClassroomRoute::Class", "AdminRoute::CustomActivities", "AdminRoute::Visibility", "AdminRoute::Limits", "AssetRoute::AiGallery", "JigEditRoute::AiCreator"];

function collect(enumName: string, value: unknown, seen: Set<string>): void {
  const [name, inner] = typeof value === "string" ? [value, undefined] : (Object.entries(value as object)[0] as [string, unknown]);
  seen.add(`${enumName}::${name}`);
  const child = CHILD[enumName]?.[name];
  if (typeof child === "string") collect(child, inner, seen);
  else if (Array.isArray(child)) collect(child[1], (inner as unknown[])[child[0]], seen);
  if (enumName === "UserRoute" && name === "Subscribe2") {
    const status = ((inner as unknown[])[1] as { redirect_status?: unknown } | null)?.redirect_status;
    if (typeof status === "string") seen.add(`SetupIntentStatus::${status}`);
  }
}

test("every variant of every enum of routes.rs is in a constructed row, but the ones not captured yet", () => {
  const seen = new Set<string>();
  for (const row of golden.constructed) collect("Route", row.route, seen);
  const missing = Object.entries(VARIANTS).flatMap(([e, [, vs]]) => vs.filter((v) => !seen.has(`${e}::${v}`)).map((v) => `${e}::${v}`));
  assert.deepStrictEqual(missing, NOT_YET_CAPTURED);
});

test("roundTrips says whether from_url(to_string(route)) is the route; a round trip prints the same URL", () => {
  for (const row of golden.constructed) {
    const back = row.fromUrl;
    const same = "route" in back && JSON.stringify(back.route) === JSON.stringify(row.route);
    assert.equal(row.roundTrips, same, row.variant);
    if (same && "url" in back) assert.equal(back.url, row.url, row.variant);
  }
});

test("the forms that do not round-trip today are recorded", () => {
  const broken = golden.constructed.filter((r) => !r.roundTrips).map((r) => r.variant);
  assert.ok(broken.length > 0);
  // Home.Search(None) prints /home/search, which reads back as Search(Some(default)); RegisterOauth and LoginOauth
  // print no code, which reads back as NoAuth; Subscribe2 drops the Stripe parameters.
  for (const v of ["Home.Search(None)", "User.RegisterOauth", "User.LoginOauth", "User.Subscribe2(params,promo)"]) {
    assert.ok(broken.includes(v), v);
  }
});

test("crash rows name a crash helper; the /jig/... redirect navigates before it panics", () => {
  const crashes = golden.urls.filter((r) => "crash" in r.fromUrl);
  assert.ok(crashes.length > 0);
  for (const row of golden.urls) {
    const f = row.fromUrl;
    if ("crash" in f && row.url.startsWith("/jig/")) assert.ok(f.crash === "panic" && f.navigation?.startsWith("/asset/"), row.url);
  }
  const route: Route = "NotFound";
  assert.ok(golden.urls.some((r) => "route" in r.fromUrl && r.fromUrl.route === route));
});
