import { afterEach, describe, expect, it, vi } from "vitest";
import { apiWithJigPass, createApiEnv } from "./api";
import { CSRF_STORAGE_NAME, deleteCsrfToken, loadCsrfToken, saveCsrfToken } from "./storage";

afterEach(() => localStorage.clear());

describe("storage", () => {
  it("keeps the CSRF token under the old key", () => {
    saveCsrfToken("abc");
    expect(localStorage.getItem("X-CSRF")).toBe("abc");
    expect(CSRF_STORAGE_NAME).toBe("X-CSRF");
    expect(loadCsrfToken()).toBe("abc");
    deleteCsrfToken();
    expect(localStorage.getItem("X-CSRF")).toBeNull();
  });

  it("a missing token reads as undefined and is logged in debug_log builds (unit tests build as local)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(loadCsrfToken()).toBeUndefined();
    expect(warn).toHaveBeenCalledWith("unable to load CSRF!");
  });
});

describe("the API environment", () => {
  it("uses this build's API origin, the stored token and the /user/no-auth redirect", () => {
    const navigate = vi.fn();
    const env = createApiEnv(navigate);
    expect(env.apiUrl).toBe("http://localhost:8080");
    expect(env.authOverride).toBeUndefined();
    saveCsrfToken("t");
    expect(env.loadCsrf()).toBe("t");
    env.redirectToNoAuth(401);
    // External contract: the old build loads /user/no-auth on a 401 (routes.rs:1020, fetch.rs:507).
    expect(navigate).toHaveBeenCalledWith("/user/no-auth");
  });
});

describe("a request with a student's pass", () => {
  it("sends the pass without credentials, and gives a 401 to the caller", async () => {
    const sent: Request[] = [];
    vi.stubGlobal("fetch", (request: Request) => {
      sent.push(request);
      return Promise.resolve(new Response("{}", { status: 401 }));
    });
    const answer = await apiWithJigPass("P1", "jig.GetDraft", { jig_id: "x" });
    expect(answer).toMatchObject({ ok: false, error: { kind: "Response" } });
    expect(sent.map(({ headers, credentials }) => [headers.get("x-jig-pass"), headers.get("x-csrf"), credentials])).toEqual([["P1", null, "same-origin"]]);
  });

  it("reports a lost connection as an error", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await apiWithJigPass("P1", "jig.GetDraft", { jig_id: "x" })).toEqual({ ok: false, error: { kind: "Connection" } });
  });
});
