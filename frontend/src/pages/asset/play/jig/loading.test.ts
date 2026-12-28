import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures } from "../../../../contract/index";
import { setLimits } from "../../../../lib/limits";
import { categoryLabels, loadData, STR_PREMIUM } from "./actions";
import { STR_FREE_ACCOUNT_LIMIT } from "./restrictions";
import { createSidebarState, loadAges } from "./sidebar/state";
import { createJigPlayerState } from "./state";
import { createHarness, JIG_ID, makeJig, moduleId, OPTIONS, settle, signIn, stableId, type Harness } from "./testing";

const METADATA = { resource_types: [], age_ranges: [] };
const OTHER_USER = { ...fixtures.userProfile, id: "00000000-0000-4000-8000-0000000000ff" };

let harness: Harness;
beforeEach(async () => {
  localStorage.clear();
  setLimits({});
  await signIn(null);
  harness = createHarness();
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function loadUpToJig(): Promise<void> {
  await settle();
  await harness.answer("category.Get", { categories: [] });
  await harness.answer("meta.Get", METADATA);
  await harness.answer("jig.GetJigPlaylists", { playlists: [] });
}

function player(options: Partial<typeof OPTIONS> = {}, startModuleId: string | null = null) {
  const state = createJigPlayerState(JIG_ID, startModuleId, { ...OPTIONS, ...options }, harness.env);
  loadData(state);
  return state;
}

describe("the requests at load", () => {
  it("go out one after the other, each after the answer before it", async () => {
    await signIn(OTHER_USER);
    const state = player();
    expect(harness.names()).toEqual([]);
    await settle();
    expect(harness.names()).toEqual(["withAuth category.Get"]);
    expect(harness.requests[0]?.data).toEqual({ ids: "", scope: "Descendants" });
    await harness.answer("category.Get", { categories: [] });
    expect(harness.names().slice(1)).toEqual(["withAuth meta.Get"]);
    await harness.answer("meta.Get", METADATA);
    expect(harness.names().slice(2)).toEqual(["noAuth jig.GetJigPlaylists"]);
    await harness.answer("jig.GetJigPlaylists", { playlists: [] });
    expect(harness.names().slice(3)).toEqual(["noAuth jig.GetLive"]);
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    expect(harness.names().slice(4)).toEqual(["withAuth jig.Liked"]);
    expect(harness.env.viewedJig).not.toHaveBeenCalled();
    expect(state.jig.get()).toBeNull();
    await harness.answer("jig.Liked", { is_liked: true });
    expect(state.jig.get()?.id).toBe(JIG_ID);
    expect(state.jigLiked.get()).toBe(true);
    expect(harness.env.viewedJig).toHaveBeenCalledWith(JIG_ID);
    expect(harness.names()).toHaveLength(5);
  });

  it("run beside the sidebar's request for the ages, which starts second", async () => {
    const state = player();
    loadAges(createSidebarState(state));
    await settle();
    expect(harness.names()).toEqual(["withAuth category.Get", "noAuth meta.Get"]);
  });

  it("ask for a draft without its like", async () => {
    await signIn(OTHER_USER);
    const state = player({ draft_or_live: "Draft" });
    await loadUpToJig();
    await harness.answer("jig.GetDraft", makeJig(["Memory"], { draftOrLive: "draft" }));
    expect(harness.names().slice(3)).toEqual(["noAuth jig.GetDraft"]);
    expect(state.jigLiked.get()).toBe(false);
  });

  it("ask for no like without a user or for the author, and take a failed one as no like", async () => {
    player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    expect(harness.names()).not.toContain("withAuth jig.Liked");

    harness = createHarness();
    await signIn(fixtures.userProfile);
    player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    expect(harness.names()).not.toContain("withAuth jig.Liked");

    harness = createHarness();
    await signIn(OTHER_USER);
    const state = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    await harness.fail("jig.Liked");
    expect(state.jigLiked.get()).toBe(false);
  });
});

describe("the person who may not play", () => {
  const premium = makeJig(["Memory"], {}, { adminData: { ...fixtures.jigResponse.adminData, premium: true } });

  it("sees the premium dialog, before the quota is looked at", async () => {
    localStorage.setItem("PLAYED_WITHOUT_LOGIN_COUNT", "2");
    const state = player({ quota: true });
    await loadUpToJig();
    await harness.answer("jig.GetLive", premium);
    expect(harness.env.dialogPremium).toHaveBeenCalledWith(STR_PREMIUM);
    expect(state.loginPopupShown.get()).toBe(false);
    expect(state.jig.get()).toBeNull();
  });

  it("is asked to log in after the free plays, only with a quota", async () => {
    localStorage.setItem("PLAYED_WITHOUT_LOGIN_COUNT", "2");
    const state = player({ quota: true });
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    expect(state.loginPopupShown.get()).toBe(true);
    expect(state.jig.get()).toBeNull();

    harness = createHarness();
    const free = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    expect(free.jig.get()).not.toBeNull();
  });

  it("sees the plan dialog after five plays with a free account", async () => {
    await signIn({ ...OTHER_USER, daily_jig_play_count: 5 });
    const state = player({ quota: true });
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"]));
    await harness.answer("jig.Liked", { is_liked: false });
    expect(harness.env.dialogPlay).toHaveBeenCalledWith(STR_FREE_ACCOUNT_LIMIT);
    expect(state.jig.get()).toBeNull();
  });

  it("is never a student", async () => {
    localStorage.setItem("PLAYED_WITHOUT_LOGIN_COUNT", "2");
    const state = player({ quota: true, is_student: true });
    await loadUpToJig();
    await harness.answer("jig.GetLive", premium);
    expect(state.jig.get()).not.toBeNull();
  });
});

describe("the JIG's settings", () => {
  const settings = { direction: "rtl", scoring: true, dragAssist: true } as const;

  it("count where the URL has none", async () => {
    const state = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"], { defaultPlayerSettings: settings }));
    expect([state.direction.get(), state.scoring.get(), state.dragAssist.get(), state.maxPoints.get()]).toEqual(["rtl", true, true, 10]);
  });

  it("each give way to the URL's", async () => {
    const state = player({ direction: "LeftToRight", scoring: false, drag_assist: false });
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Memory"], { defaultPlayerSettings: settings }));
    expect([state.direction.get(), state.scoring.get(), state.dragAssist.get()]).toEqual(["ltr", false, false]);
  });

  it("open the module of the URL, or the first when the JIG does not have it", async () => {
    const state = player({}, moduleId(1));
    expect(state.activeModule.get()).toBeNull();
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Cover", "Memory"]));
    expect(state.activeModule.get()).toBe(1);

    harness = createHarness();
    const other = player({}, moduleId(7));
    await loadUpToJig();
    await harness.answer("jig.GetLive", makeJig(["Cover", "Memory"]));
    expect(other.activeModule.get()).toBe(0);
  });
});

describe("an Assess & Review JIG", () => {
  const jig = makeJig(["Cover", "CardQuiz"], { assessReview: { reshuffle_every_play: false, topic: "t" } });
  const bank = {
    ...fixtures.questionBankResponse,
    settings: { reshuffle_every_play: false, topic: "t" },
    activities: [{ stable_module_id: stableId(1), kind: "CardQuiz", questions_per_play: 6 }],
  };

  it("deals its question bank before it shows", async () => {
    const state = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", jig);
    expect(harness.names().at(-1)).toBe("noAuth ai_creator.QuestionBankGetLive");
    expect(state.jig.get()).toBeNull();
    await harness.answer("ai_creator.QuestionBankGetLive", bank);
    expect(state.jig.get()).not.toBeNull();
    expect(state.session.seed).toBe(0);
    expect(state.session.deal).toEqual(state.assessReview?.deal);
    expect(state.assessReviewVersion.get()).toBe(1);
  });

  it("plays without a deal when the answer is no bank", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const state = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", jig);
    await harness.answer("ai_creator.QuestionBankGetLive", {});
    expect(warn.mock.calls.map(([message]) => message)).toContain("Assess & Review: no question bank, playing without a deal:");
    expect(state.jig.get()).not.toBeNull();
    expect(state.assessReview).toBeUndefined();
  });

  it("plays without a deal when it has no bank", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const state = player();
    await loadUpToJig();
    await harness.answer("jig.GetLive", jig);
    await harness.fail("ai_creator.QuestionBankGetLive");
    expect(warn.mock.calls.map(([message]) => message)).toEqual(["load categories", "inside call", "Assess & Review: no question bank, playing without a deal:"]);
    expect(state.jig.get()).not.toBeNull();
    expect(state.assessReview).toBeUndefined();
    expect(state.maxPoints.get()).toBe(10);
  });
});

it("labels a category with its parents' names", () => {
  const category = (id: string, children?: unknown[]) => ({ id, name: id.toUpperCase(), user_scopes: [], created_at: "", updated_at: null, ...(children ? { children } : {}) });
  const labels = categoryLabels([category("a", [category("b", [category("c")])]), category("d")] as never);
  expect([...labels]).toEqual([["a", "A"], ["b", "A/B"], ["c", "A/B/C"], ["d", "D"]]);
});
