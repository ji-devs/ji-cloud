import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures, type PlanTier, type UserProfile } from "../contract/index";
import { api } from "./api";
import {
  audioDisplayNameBackground,
  audioDisplayNameNegative,
  audioDisplayNamePositive,
  createCourse,
  createJig,
  createPlaylist,
  createResource,
  DAY_MS,
  defaultPlayerOptionsFromId,
  getLink,
  HOUR_MS,
  isDraft,
  isPreview,
  defaultJigPlayerOptions,
  publishedAtString,
  WEEK_MS,
  YEAR_MS,
} from "./asset";
import { newBody } from "./module-body/index";
import { setLimits } from "./limits";
import { goToUrl } from "./routes";
import { refresh } from "./user";

vi.mock("./api", () => ({ api: { withAuth: vi.fn(), withAuthStatus: vi.fn() } }));
const signedIn = vi.hoisted((): { user: UserProfile | null } => ({ user: null }));
vi.mock("./user", () => ({
  refresh: vi.fn(() => Promise.resolve()),
  getPlanTier: () => signedIn.user?.account_summary?.plan_tier ?? "Free",
  withUser: <T>(read: (user: UserProfile) => T) => (signedIn.user === null ? undefined : read(signedIn.user)),
}));

const ID = "00000000-0000-4000-8000-0000000000d1";

describe("audio names", () => {
  it("the picker's names; a legacy background has none", () => {
    expect(audioDisplayNameBackground("funForKids")).toBe("Fun for Kids");
    expect(audioDisplayNameBackground("legacyNapTime")).toBe("?");
    expect(audioDisplayNamePositive("voiceYippee")).toBe("Voice Yippee");
    expect(audioDisplayNameNegative("ohNo")).toBe("Oh No");
  });
});

describe("publishedAtString", () => {
  const NOW = Date.parse("2026-01-01T00:00:00Z");
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    return () => void vi.useRealTimers();
  });
  const ago = (ms: number): string => new Date(NOW - ms).toISOString();

  it("pins the units: hour, day, week, a year of 365 days and no month", () => {
    expect([HOUR_MS, DAY_MS, WEEK_MS, YEAR_MS]).toEqual([3_600_000, 86_400_000, 604_800_000, 31_536_000_000]);
  });

  it.each([
    [0, "0 hours ago", "0 H ago"],
    [HOUR_MS - 1, "0 hours ago", "0 H ago"],
    [HOUR_MS, "1 hour ago", "1 H ago"],
    [DAY_MS - 1, "23 hours ago", "23 H ago"],
    [DAY_MS, "1 day ago", "1 D ago"],
    [WEEK_MS - 1, "6 days ago", "6 D ago"],
    [WEEK_MS, "1 week ago", "1 W ago"],
    [YEAR_MS - 1, "52 weeks ago", "52 W ago"],
    [YEAR_MS, "1 year ago", "1 Y ago"],
    [YEAR_MS * 2, "2 years ago", "2 Y ago"],
  ])("%i ms", (ms, long, short) => {
    expect(publishedAtString(ago(ms), false)).toBe(long);
    expect(publishedAtString(ago(ms), true)).toBe(short);
  });

  it("a time in the future is now", () => {
    // (2^64 - 1000) / YEAR_MS = 584942417, which fits u32.
    expect(publishedAtString(ago(-1000), false)).toBe("0 hours ago");
  });
});

describe("player options and links", () => {
  it("the default of each type, live or draft; a resource has none", () => {
    const draft = defaultPlayerOptionsFromId({ jigId: ID }, "Draft");
    expect(draft).toEqual({
      Jig: { draft_or_live: "Draft", play_token: null, players_name: null, is_student: false, quota: false, direction: null, scoring: null, drag_assist: null },
    });
    expect(isDraft(draft)).toBe(true);
    expect(defaultPlayerOptionsFromId({ playlistId: ID })).toEqual({ Playlist: { draft_or_live: "Live", is_student: false } });
    const course = defaultPlayerOptionsFromId({ courseId: ID });
    expect(course).toEqual({ Course: { draft_or_live: "Live", is_student: false } });
    expect(isDraft(course)).toBe(false);
    expect([isPreview(draft), isPreview(course)]).toEqual([true, false]);
    expect(isPreview({ Jig: { ...defaultJigPlayerOptions("Draft"), is_student: true } })).toBe(false);
    expect(isPreview({ Course: { draft_or_live: "Draft", is_student: true } })).toBe(true);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => defaultPlayerOptionsFromId({ resourceId: ID })).toThrow("not implemented");
    document.body.innerHTML = "";
  });

  it("the link of each content; a course video has none", () => {
    const user = `http://localhost:9000/test-bucket/media/user/${ID}`;
    expect(getLink({ imageId: ID })).toBe(`${user}/original.png`);
    expect(getLink({ audioId: ID })).toBe(`${user}/audio.mp3`);
    expect(getLink({ pdfId: ID })).toBe(`${user}/document.pdf`);
    expect(getLink({ link: "https://example.org" })).toBe("https://example.org");
    for (const link of ["mailto:a@example.org", "data:text/html,a", "no address"]) expect(getLink({ link })).toBe("about:blank");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const video = { url: "u", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null };
    expect(() => getLink({ video })).toThrow("not yet implemented");
    document.body.innerHTML = "";
  });
});

describe("creating", () => {
  const plan = (tier: PlanTier): Partial<UserProfile> => ({
    account_summary: { account_id: null, school_id: null, school_name: null, plan_type: null, plan_tier: tier, overridden: false, subscription_status: null, is_admin: false, overdue: false, verified: true },
  });
  const user = (counts: Partial<UserProfile>): UserProfile => ({ ...fixtures.r2UserProfileListsFull, ...plan("Basic"), total_jig_count: 0, resource_count: 0, playlist_count: 0, course_count: 0, ...counts });
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  const created = { ok: true, value: { id: ID } } as const;

  beforeEach(() => {
    signedIn.user = user({});
    setLimits({});
    vi.mocked(refresh).mockClear();
    vi.mocked(api.withAuth).mockReset().mockResolvedValue(created as never);
    vi.mocked(api.withAuthStatus).mockReset().mockResolvedValue({ result: created, status: 201 } as never);
  });
  afterEach(() => goToUrl("/"));

  it.each([
    ["createJig", createJig, { total_jig_count: 3 }, "Wanting to create more JIGs? Upgrade to Pro to create UNLIMITED JIGs."],
    ["createResource", createResource, { resource_count: 3 }, "Looking to add your own resources? Upgrade now for UNLIMITED access to Jigzi Studio."],
    ["createPlaylist", createPlaylist, { playlist_count: 0 }, "Looking to create a playlist? Upgrade now for UNLIMITED access to Jigzi Studio."],
    ["createCourse", createCourse, { course_count: 3 }, "Looking to create a course? Upgrade now for UNLIMITED access to Jigzi Studio."],
  ])("%s: more than the free plan has asks for an upgrade instead", async (_name, create, counts, message) => {
    signedIn.user = user({ ...plan("Free"), ...counts });
    const dialogLimit = vi.fn<(message: string) => void>();
    create(dialogLimit);
    await settle();
    expect(dialogLimit.mock.calls.map(([text]) => text.replace(/\s+/g, " ").trim())).toEqual([message]);
    expect(api.withAuth).not.toHaveBeenCalled();
    expect(api.withAuthStatus).not.toHaveBeenCalled();
  });

  it("the Basic plan may make any number of playlists", async () => {
    signedIn.user = user({ playlist_count: 20 });
    const dialogLimit = vi.fn();
    createPlaylist(dialogLimit);
    await settle();
    expect(dialogLimit).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe(`/asset/edit/playlist/${ID}`);
  });

  it("a JIG: the default request, a user refresh, the editor", async () => {
    createJig(() => undefined);
    await settle();
    const call = vi.mocked(api.withAuthStatus).mock.calls[0];
    expect(call?.slice(0, 2)).toEqual(["jig.Create", {}]);
    expect(JSON.stringify(call?.[2])).toBe('{"displayName":"","language":"","description":"","defaultPlayerSettings":{"direction":"ltr","scoring":false,"dragAssist":false}}');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${ID}`);
  });

  it("a JIG the API refuses with 402 shows the dialog and stays", async () => {
    vi.mocked(api.withAuthStatus).mockResolvedValue({ result: { ok: false, error: { kind: "Parse" } }, status: 402 });
    const dialogLimit = vi.fn();
    createJig(dialogLimit);
    await settle();
    expect(dialogLimit).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("Wanting to create more JIGs?"));
    expect(window.location.pathname).toBe("/");
  });

  it.each([
    ["createResource", createResource, "resource.Create", { resourceId: ID }, `/asset/edit/resource/${ID}`],
    ["createPlaylist", createPlaylist, "playlist.Create", { playlistId: ID }, `/asset/edit/playlist/${ID}`],
  ] as const)("%s adds the cover before it opens the editor", async (_name, create, endpoint, parent, path) => {
    create(() => undefined);
    await settle();
    const calls = vi.mocked(api.withAuth).mock.calls;
    expect(JSON.stringify(calls[0])).toBe(`["${endpoint}",{},{"displayName":"","description":"","language":""}]`);
    expect(JSON.stringify(calls[1])).toBe(JSON.stringify(["module.Create", {}, { ...parent, body: newBody("ResourceCover") }]));
    expect(calls).toHaveLength(2);
    expect(refresh).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe(path);
  });

  it("a course starts public, with a cover", async () => {
    createCourse(() => undefined);
    await settle();
    expect(vi.mocked(api.withAuth).mock.calls).toEqual([
      ["course.Create", {}, { displayName: "", description: "", language: "" }],
      ["course.UpdateDraftData", { course_id: ID }, { privacyLevel: "public" }],
      ["module.Create", {}, { courseId: ID, body: newBody("ResourceCover") }],
    ]);
    expect(window.location.pathname).toBe(`/asset/edit/course/${ID}`);
  });

  it("a refused request crashes the task: no editor opens", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    vi.mocked(api.withAuth).mockRejectedValue(new TypeError("no such field"));
    createCourse(() => undefined);
    await settle();
    expect(document.body.innerHTML).toBe("<panic-message></panic-message>");
    expect(window.location.pathname).toBe("/");
    document.body.innerHTML = "";
  });
});
