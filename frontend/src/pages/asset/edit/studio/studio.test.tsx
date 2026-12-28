import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type UserProfile } from "../../../../contract/index";
import { initUser, setUser } from "../../../../lib/auth";
import { setLimits } from "../../../../lib/limits";
import type { Mutable } from "../../../../lib/mutable";
import { byText, click, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { Studio } from "./studio";

const page = vi.hoisted(() => ({ created: new Array<string>(), limits: new Array<string>(), urls: new Array<string>(), opened: new Array<string>(), ai: new Array<Mutable<boolean>>() }));
vi.mock("../../../../ui/page-header/page-header", () => ({ PageHeader: () => null }));
vi.mock("../../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogLimit: (message: string) => page.limits.push(message) }));
vi.mock("../../../../ui/ai-creator/ai-creator", async () => {
  const { createMutable } = await import("../../../../lib/mutable");
  return {
    aiCreatorAvailable: () => {
      const available = createMutable(false);
      page.ai.push(available);
      return available;
    },
    openAiCreator: () => page.opened.push("ai"),
  };
});
vi.mock("../../../../lib/asset", () => ({
  createJig: () => page.created.push("jig"),
  createPlaylist: () => page.created.push("playlist"),
  createResource: () => page.created.push("resource"),
}));
vi.mock("../../../../lib/routes", async (original) => ({ ...(await original<typeof import("../../../../lib/routes")>()), goTo: (route: object) => page.urls.push(JSON.stringify(route)), goToUrl: (url: string) => page.urls.push(url) }));

function signIn(plan: "Free" | "Pro", counts: Partial<UserProfile>): void {
  setUser({
    ...fixtures.r2UserProfileListsFull,
    account_summary: { account_id: null, school_id: null, school_name: null, overridden: false, subscription_status: null, is_admin: false, overdue: false, verified: true, plan_type: null, plan_tier: plan },
    ...counts,
  });
}

beforeEach(async () => {
  stubBrowser();
  setLimits({});
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 401 }) } });
  for (const list of Object.values(page)) list.length = 0;
});
afterEach(unmountAll);

const CREATE = ["Create a JIG", "Create a Playlist", "Add a Resource"];

it("a card for each type creates one or opens its gallery; the button for a course never shows (PB-AUD-004)", async () => {
  signIn("Pro", { total_jig_count: 100, playlist_count: 100, resource_count: 100 });
  mount(() => <Studio />);
  for (const text of CREATE) click(byText(text));
  await vi.waitFor(() => expect([page.created.length, page.limits.length]).toContain(CREATE.length));
  expect(page.created).toEqual(["jig", "playlist", "resource"]);
  for (const text of ["My JIGs", "My Playlists", "My Resources"]) click(byText(text));
  expect(page.urls).toEqual(["/asset/edit/jig-gallery", "/asset/edit/playlist-gallery", "/asset/edit/resource-gallery"]);
  expect(document.body.textContent).not.toContain("Course");
  expect(byText("Help").getAttribute("href")).toBe("/home/help");
});

it("a plan that allows no more shows the limit instead", async () => {
  signIn("Free", { total_jig_count: 3, playlist_count: 0, resource_count: 3 });
  mount(() => <Studio />);
  for (const text of CREATE) click(byText(text));
  await vi.waitFor(() => expect([page.created.length, page.limits.length]).toContain(CREATE.length));
  expect(page.created).toEqual([]);
  expect(page.limits.map((text) => text.trim().split("\n")[0]).toSorted()).toEqual([
    "Wanting to create a playlist?",
    "Wanting to create more JIGs?",
    "Wanting to create more resources?",
  ]);
});

it("the card of the AI Creator shows once it is available: anywhere on it opens it, its link the gallery", () => {
  signIn("Pro", {});
  mount(() => <Studio />);
  expect(document.body.textContent).not.toContain("My AI Creations");
  page.ai[0]?.set(true);
  flush();
  click(byText("My AI Creations"));
  expect([page.opened, page.urls]).toEqual([[], [JSON.stringify({ Asset: "AiGallery" })]]);
  click(byText("AI Creator"));
  click(byText("Describe what you need and get a ready-to-edit JIG in seconds."));
  expect(page.opened).toEqual(["ai", "ai"]);
});
