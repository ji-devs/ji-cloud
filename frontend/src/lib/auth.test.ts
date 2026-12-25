import { readFileSync } from "node:fs";
import path from "node:path";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { fixtures, wireFixtures, type Answer, type EndpointKey, type Route, type UserProfile, type WithStatus } from "../contract/index";
import type { AuthEnv } from "./auth";
import { PANIC_MESSAGE_HTML } from "./crash";

// The user is page-wide state, as USER was: every test starts from a fresh module, like a new page load.
// The crash classes are re-imported with it, so instanceof sees the fresh module's class.
type Auth = typeof import("./auth");
let auth: Auth;
let PanicError: typeof import("./crash").PanicError;
beforeEach(async () => {
  vi.resetModules();
  auth = await import("./auth");
  ({ PanicError } = await import("./crash"));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

const PROFILE: UserProfile = fixtures.r2UserProfileListsFull;

/** The URL Route::to_string gives for `route` (contract/wire/fixtures/routes.json, constructed rows). */
function routeGolden(route: Route): string {
  const row = wireFixtures.routeTable.constructed.find((r) => JSON.stringify(r.route) === JSON.stringify(route));
  if (row === undefined) throw new Error(`no routes.json row for ${JSON.stringify(route)}`);
  return row.url;
}

// The X-CSRF rows of contract/wire/fixtures/storage.json (the old build's writes and deletes).
type CsrfWrite = { key: string; argument: string; localStorage: Record<string, string> };
type CsrfDelete = { op: string; before: Record<string, string>; result: boolean; after: Record<string, string> };
const storageGolden = JSON.parse(readFileSync(path.resolve(__dirname, "../contract/wire/fixtures/storage.json"), "utf8")) as {
  writes: CsrfWrite[];
  uiFlags: Array<CsrfDelete | { op?: string }>;
};
const CSRF_WRITES = storageGolden.writes.filter((row) => row.key === "X-CSRF");
const CSRF_DELETES = storageGolden.uiFlags.filter((row): row is CsrfDelete => row.op === "X-CSRF-delete");
const localStorageContents = (): Record<string, string> =>
  Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "").map((key) => [key, localStorage.getItem(key) ?? ""]));
const withSummary = (summary: Partial<NonNullable<UserProfile["account_summary"]>> | undefined): UserProfile => {
  const base = PROFILE.account_summary ?? {
    account_id: null,
    school_id: null,
    school_name: null,
    plan_type: null,
    plan_tier: "Free" as const,
    overridden: false,
    subscription_status: null,
    is_admin: false,
    overdue: false,
    verified: true,
  };
  const { account_summary: _dropped, ...rest } = PROFILE;
  return summary === undefined ? rest : { ...rest, account_summary: { ...base, ...summary } };
};

type Reply = { ok: true; value: unknown } | { ok: false; error: unknown };

function makeEnv(answers: { status?: { result: Reply; status: number }; auth?: Reply } = {}) {
  const calls: Array<[string, string]> = [];
  const assigned: string[] = [];
  const alerts: string[] = [];
  const client: AuthEnv["client"] = {
    withAuthStatus: async <K extends EndpointKey>(key: K) => {
      calls.push(["withAuthStatus", key]);
      return (answers.status ?? { result: { ok: false, error: { kind: "Connection" } }, status: 0 }) as WithStatus<Answer<K>>;
    },
    withAuth: async <K extends EndpointKey>(key: K) => {
      calls.push(["withAuth", key]);
      return (answers.auth ?? { ok: true, value: null }) as Answer<K>;
    },
  };
  const env = {
    client,
    location: () => ({ origin: "http://localhost:4104", pathname: "/asset/edit/studio", search: "?x=1" }),
    assign: (href: string) => assigned.push(href),
    alert: (message: string) => alerts.push(message),
  } satisfies AuthEnv;
  return { env, calls, assigned, alerts };
}

describe("the user (init/user.rs)", () => {
  it("reading it before initUser crashes, as get_user_mutable's unwrap_ji did", () => {
    expect(() => auth.getUser()).toThrow(PanicError);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  });

  it("setting it before initUser crashes too (user.rs:39-41 get_user_mutable().set)", () => {
    expect(() => auth.setUser(PROFILE)).toThrow(PanicError);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  });

  it("init asks for the profile without the 401/403 redirect; an Ok answer signs in", async () => {
    const { env, calls } = makeEnv({ status: { result: { ok: true, value: PROFILE }, status: 200 } });
    await auth.initUser(env);
    expect(calls).toEqual([["withAuthStatus", "user.profile.Get"]]);
    expect(auth.getUser()).toBe(PROFILE);
    expect(auth.isUserSet()).toBe(true);
    expect(auth.getUserId()).toBe(PROFILE.id);
    expect(auth.getUserEmail()).toBe(PROFILE.email);
  });

  it("asks again when the server could not tell who is signed in", async () => {
    vi.useFakeTimers();
    const { env } = makeEnv();
    const withAuthStatus = vi.fn()
      .mockResolvedValueOnce({ result: { ok: false, error: { kind: "Connection" } }, status: 0 })
      .mockResolvedValue({ result: { ok: true, value: PROFILE }, status: 200 });
    const started = auth.initUser({ client: { ...env.client, withAuthStatus } });
    await vi.advanceTimersByTimeAsync(600);
    await started;
    expect(withAuthStatus).toHaveBeenCalledTimes(2);
    expect(auth.getUser()).toBe(PROFILE);
    vi.useRealTimers();
  });

  it("every Err is signed out in the end: 401, server error, offline", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    onTestFinished(() => { vi.useRealTimers(); });
    for (const status of [
      { result: { ok: false, error: { kind: "Response", error: {} } }, status: 401 },
      { result: { ok: false, error: { kind: "Parse" } }, status: 500 },
      { result: { ok: false, error: { kind: "Connection" } }, status: 0 },
    ] as const) {
      vi.resetModules();
      auth = await import("./auth");
      const started = auth.initUser(makeEnv({ status }).env);
      await vi.advanceTimersByTimeAsync(3_000);
      await started;
      expect(auth.getUser()).toBeNull();
      expect(auth.isUserSet()).toBe(false);
      expect(auth.getUserId()).toBeNull();
      expect(auth.getPlanTier()).toBe("Free");
      expect(auth.withUser((u) => u.id)).toBeUndefined();
    }
  });

  it("only the first init sets the user (OnceCell::set)", async () => {
    await auth.initUser(makeEnv({ status: { result: { ok: false, error: { kind: "Connection" } }, status: 0 } }).env);
    await auth.initUser(makeEnv({ status: { result: { ok: true, value: PROFILE }, status: 200 } }).env);
    expect(auth.getUser()).toBeNull();
  });

  it("refresh uses the redirecting helper and keeps the old user on Err", async () => {
    await auth.initUser(makeEnv({ status: { result: { ok: true, value: PROFILE }, status: 200 } }).env);
    const failed = makeEnv({ auth: { ok: false, error: { kind: "Connection" } } });
    await auth.refreshUser(failed.env);
    expect(failed.calls).toEqual([["withAuth", "user.profile.Get"]]);
    expect(auth.getUser()).toBe(PROFILE);
    const updated = { ...PROFILE, jig_count: PROFILE.jig_count + 1 };
    await auth.refreshUser(makeEnv({ auth: { ok: true, value: updated } }).env);
    expect(auth.getUser()).toBe(updated);
  });

  it("the reactive read follows set after a flush", async () => {
    await auth.initUser(makeEnv().env);
    const user = auth.userSignalOf();
    const plan = auth.planTypeSignal();
    expect(user()).toBeNull();
    auth.setUser(withSummary({ plan_type: "individual-pro-monthly" }));
    flush();
    expect(plan()).toBe("individual-pro-monthly");
    auth.setUser(null);
    flush();
    expect(user()).toBeNull();
    expect(plan()).toBeNull();
  });

  it("every set notifies, also with the same value (futures-signals Mutable::set)", async () => {
    // The Solid instance auth.ts was loaded with after resetModules, so the effect tracks the same signal.
    const solid = await import("solid-js");
    await auth.initUser(makeEnv().env);
    const user = auth.userSignalOf();
    const seen: Array<UserProfile | null> = [];
    const dispose = solid.createRoot((dispose) => {
      solid.createEffect(
        () => user(),
        (value) => {
          seen.push(value);
        },
      );
      return dispose;
    });
    solid.flush();
    expect(seen).toEqual([null]);
    auth.setUser(PROFILE);
    solid.flush();
    auth.setUser(PROFILE);
    solid.flush();
    expect(seen).toEqual([null, PROFILE, PROFILE]);
    dispose();
  });

  it("school id, plan type and plan tier come from the account summary", async () => {
    await auth.initUser(makeEnv().env);
    auth.setUser(withSummary(undefined));
    expect(auth.getSchoolId()).toBeNull();
    expect(auth.getPlanType()).toBeNull();
    expect(auth.getPlanTier()).toBe("Free");
    auth.setUser(withSummary({ school_id: "00000000-0000-0000-0000-000000000001", plan_type: "school-level1-monthly", plan_tier: "Pro", subscription_status: null }));
    expect(auth.getSchoolId()).toBe("00000000-0000-0000-0000-000000000001");
    expect(auth.getPlanType()).toBe("school-level1-monthly");
    expect(auth.getPlanTier()).toBe("Pro");
  });

  it("a null account_summary (accepted by the decoder) reads as no summary: Free, no school, no plan (user.rs:89-99)", async () => {
    await auth.initUser(makeEnv().env);
    const decoded: UserProfile = JSON.parse(JSON.stringify({ ...withSummary(undefined), account_summary: null }));
    auth.setUser(decoded);
    expect(auth.getPlanTier()).toBe("Free");
    expect(auth.getSchoolId()).toBeNull();
    expect(auth.getPlanType()).toBeNull();
  });

  it("plan tier: Active and Canceled keep the tier, every other status reads as Free (billing.rs:388)", async () => {
    await auth.initUser(makeEnv().env);
    const tiers: Record<string, string> = {};
    for (const status of ["Active", "Canceled", "Inactive", "Expired", "Paused"] as const) {
      auth.setUser(withSummary({ plan_tier: "Basic", subscription_status: status }));
      tiers[status] = auth.getPlanTier();
    }
    expect(tiers).toEqual({ Active: "Basic", Canceled: "Basic", Inactive: "Free", Expired: "Free", Paused: "Free" });
  });
});

describe("completeLogin (login/actions.rs do_success)", () => {
  const at = (search: string) => {
    const made = makeEnv();
    return { ...made, env: { ...made.env, location: () => ({ origin: "http://localhost:4104", pathname: "/user/login", search }) } };
  };

  it("saves the token under X-CSRF and goes to the redirect on this origin", () => {
    const { env, assigned } = at("?redirect=%2Fasset%2Fedit%2Fstudio%3Fx%3D1");
    auth.completeLogin(env, "csrf-1");
    expect(localStorage.getItem("X-CSRF")).toBe("csrf-1");
    expect(assigned).toEqual(["http://localhost:4104/asset/edit/studio?x=1"]);
  });

  it("no redirect goes to the bare origin", () => {
    const { env, assigned } = at("");
    auth.completeLogin(env, "t");
    expect(assigned).toEqual(["http://localhost:4104"]);
  });

  it.each(["@example.test", ".example.test", ":80", "//example.test", "/\\example.test", "https://example.test", "%252Fhome", "%25E0%25A4%25A"])(
    "a redirect that is not a path of this site goes to the bare origin: %s",
    (redirect) => {
      const { env, assigned } = at(`?redirect=${redirect}`);
      auth.completeLogin(env, "t");
      expect(localStorage.getItem("X-CSRF")).toBe("t");
      expect(assigned).toEqual(["http://localhost:4104"]);
    },
  );

  it("a stray % in a path stays as it is", () => {
    const { env, assigned } = at("?redirect=%2Fhome%3Fq%3D100%25");
    auth.completeLogin(env, "t");
    expect(assigned).toEqual(["http://localhost:4104/home?q=100%"]);
  });
});

describe("navigateToLogin (window.rs) and logout (page_header/actions.rs)", () => {
  it("navigateToLogin passes path and query as the redirect, printed by the route port (routes.json)", () => {
    const { env, assigned } = makeEnv();
    auth.navigateToLogin(env);
    const golden = routeGolden({ User: { Login: { redirect: "/asset/edit/studio?x=1", basic_tried_oauth: false } } });
    expect(golden).toBe("/user/login?redirect=%2Fasset%2Fedit%2Fstudio%3Fx%3D1");
    expect(assigned).toEqual([`http://localhost:4104${golden}`]);
  });

  it("navigateToLogin from the site root still writes the redirect", () => {
    const made = makeEnv();
    auth.navigateToLogin({ ...made.env, location: () => ({ origin: "http://localhost:4104", pathname: "/", search: "" }) });
    expect(made.assigned).toEqual(["http://localhost:4104/user/login?redirect=%2F"]);
  });

  it("logout deletes the session with auth, removes the token and goes to login", async () => {
    localStorage.setItem("X-CSRF", "t");
    const { env, calls, assigned, alerts } = makeEnv({ auth: { ok: true, value: null } });
    await auth.logout(env);
    expect(calls).toEqual([["withAuth", "session.Delete"]]);
    expect(localStorage.getItem("X-CSRF")).toBeNull();
    expect(assigned).toEqual(["http://localhost:4104/user/login?redirect=%2Fasset%2Fedit%2Fstudio%3Fx%3D1"]);
    expect(alerts).toEqual([]);
  });

  it("a failed server call keeps the token, and alerts", async () => {
    localStorage.setItem("X-CSRF", "t");
    const { env, assigned, alerts } = makeEnv({ auth: { ok: false, error: { kind: "Connection" } } });
    await auth.logout(env);
    expect(localStorage.getItem("X-CSRF")).toBe("t");
    expect(assigned).toEqual([]);
    expect(alerts).toEqual([auth.STR_LOGOUT_ERROR]);
    expect(auth.STR_LOGOUT_ERROR).toBe("Error logging out!");
  });

  it("a storage that refuses removeItem is the local Err: alert, no navigation", async () => {
    localStorage.setItem("X-CSRF", "t");
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const { env, assigned, alerts } = makeEnv({ auth: { ok: true, value: null } });
    await auth.logout(env);
    expect(assigned).toEqual([]);
    expect(alerts).toEqual(["Error logging out!"]);
  });

  it("a 401/403 on logout never resumes: the client parks the task, so the token stays (PB-Q-_shared-chrome-12)", async () => {
    localStorage.setItem("X-CSRF", "t");
    const made = makeEnv();
    const parked: AuthEnv["client"] = { ...made.env.client, withAuth: () => new Promise<never>(() => undefined) };
    const env = { ...made.env, client: parked };
    let settled = false;
    void auth.logout(env).then(() => {
      settled = true;
    });
    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));
    expect(settled).toBe(false);
    expect(localStorage.getItem("X-CSRF")).toBe("t");
  });

  it("the browser environment uses the shared client and the window", () => {
    const env = auth.createBrowserAuthEnv();
    expect(typeof env.client.withAuth).toBe("function");
    expect(env.location()).toEqual({ origin: window.location.origin, pathname: window.location.pathname, search: window.location.search });
  });
});

describe("the X-CSRF storage the old build wrote (contract/wire/fixtures/storage.json)", () => {
  it("has the rows these tests replay", () => {
    expect(CSRF_WRITES.length).toBe(1);
    expect(CSRF_DELETES.length).toBe(2);
  });

  it("completeLogin writes the token exactly as save_csrf_token did", () => {
    for (const row of CSRF_WRITES) {
      localStorage.clear();
      const made = makeEnv();
      auth.completeLogin({ ...made.env, location: () => ({ origin: "http://localhost:4104", pathname: "/user/login", search: "" }) }, row.argument);
      expect(localStorageContents()).toEqual(row.localStorage);
    }
  });

  it("logout removes the token exactly as delete_csrf_token did, and Ok (also with nothing stored) goes to login", async () => {
    for (const row of CSRF_DELETES) {
      localStorage.clear();
      for (const [key, value] of Object.entries(row.before)) localStorage.setItem(key, value);
      const { env, assigned, alerts } = makeEnv({ auth: { ok: true, value: null } });
      await auth.logout(env);
      expect(localStorageContents()).toEqual(row.after);
      expect(row.result).toBe(true);
      expect(alerts).toEqual([]);
      expect(assigned.length).toBe(1);
    }
  });
});
