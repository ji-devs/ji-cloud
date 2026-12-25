// Request and response tests of the typed client against the generated goldens and fixtures, with a recording
// fetch double. What the old request builder did is cited per test (frontend/apps/crates/utils/src/fetch.rs).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { endpointKeys, endpoints, type EndpointKey } from "./generated/endpoints";
import { queryFixtures } from "./generated/query-fixtures";
import { errShape, queryFields, resIsUnit, shapes } from "./client-meta";
import { ABORTED, accepts, createClient, fillPath, type ClientEnv, type Result } from "./client";
import { PanicError, UnwrapJiError } from "./crash";
import { encodeQuery, qsEncode, rustNumberDisplay } from "./query";

const API = "http://api.test";
const fixturesDir = path.resolve(__dirname, "generated/fixtures");
const readFixture = (name: string): { value: unknown; direction: string } =>
  JSON.parse(fs.readFileSync(path.join(fixturesDir, `${name}.json`), "utf8"));

class Crash extends Error {}

type Recorded = { request: Request; init: RequestInit; body: string | null };

function setup(answer: (request: Request) => Promise<Response> | Response, over: Partial<ClientEnv> = {}) {
  const sent: Recorded[] = [];
  const redirect = vi.fn();
  const expectMessages: string[] = [];
  const env: ClientEnv = {
    apiUrl: API,
    authOverride: undefined,
    loadCsrf: () => "csrf-token",
    getJigPass: () => undefined,
    redirectToNoAuth: redirect,
    unwrapOkJi: <T, E>(result: Result<T, E>): T => {
      if (result.ok) return result.value;
      throw new Crash("`unwrap_ji` failed");
    },
    expectOkJi: <T, E>(result: Result<T, E>, message: string): T => {
      if (result.ok) return result.value;
      expectMessages.push(message);
      throw new Crash(message);
    },
    panic: (message: string): never => {
      throw new Crash(message);
    },
    fetch: async (request, init) => {
      // Only JSON bodies are read back.
      const body = request.headers.get("Content-Type") === "application/json" ? await request.clone().text() : null;
      sent.push({ request, init, body });
      return answer(request);
    },
    ...over,
  };
  return { client: createClient(env), sent, redirect, expectMessages, env };
}

const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const text = (status: number, body: string) => new Response(status === 204 ? null : body, { status });
const JIG = "00000000-0000-4000-8000-000000000001";
const never = Symbol("never");
const settledWithin = async <T>(p: Promise<T>, ms = 30): Promise<T | typeof never> =>
  Promise.race([p, new Promise<typeof never>((r) => setTimeout(() => r(never), ms))]);

describe("query strings: byte-equal to the serde_qs 0.8.5 goldens", () => {
  const keys = Object.keys(queryFixtures) as Array<keyof typeof queryFixtures>;

  it("covers all 41 goldens, 9 of them decoded differently by the backend", () => {
    expect(keys).toHaveLength(41);
    expect(keys.filter((k) => queryFixtures[k].backend === "decodes-differently")).toHaveLength(9);
  });

  for (const key of keys) {
    it(`${key} (${queryFixtures[key].backend})`, () => {
      const fields = queryFields[key];
      expect(fields).toBeDefined();
      expect(encodeQuery(fields ?? [], queryFixtures[key].value)).toBe(queryFixtures[key].query);
    });
  }

  it("every GET with a request has its field order", () => {
    const gets = endpointKeys.filter((k) => endpoints[k].reqIn === "query");
    expect(gets.filter((k) => queryFields[k] === undefined)).toEqual([]);
  });

  it("encodes as serde_qs: unreserved ` * - . _`, space as +, UTF-8 percent bytes, None skipped", () => {
    expect(qsEncode("a b*c-d.e_f~g/h")).toBe("a+b*c-d.e_f%7Eg%2Fh");
    expect(qsEncode("שלום")).toBe("%D7%A9%D7%9C%D7%95%D7%9D");
    expect(encodeQuery([["a", null], ["b", null], ["c", null]], { c: 1, a: null })).toBe("c=1");
    expect(encodeQuery([["s", [["x", null], ["y", null]]]], { s: { y: true, x: "1" } })).toBe("s[x]=1&s[y]=true");
    expect(rustNumberDisplay(1e21)).toBe("1000000000000000000000");
    expect(rustNumberDisplay(0.5)).toBe("0.5");
  });
});

describe("rustNumberDisplay: Rust's f64 Display (output of serde_qs 0.8.5)", () => {
  // From a query struct written by the Rust crate: f=1e23, g=1e-7, h=0.1+0.2, i=-0.0, n=-42.
  const cases: Array<[number, string]> = [
    [1e23, "100000000000000000000000"],
    [1e-7, "0.0000001"],
    [0.1 + 0.2, "0.30000000000000004"],
    [-0, "-0"],
    [-42, "-42"],
    [0, "0"],
    [1e21, "1000000000000000000000"],
    [-1.5e-7, "-0.00000015"],
    [2 ** 53, "9007199254740992"],
    [2 ** 53 + 2, "9007199254740994"],
    [2 ** 64, "18446744073709552000"],
    [1.2345e25, "12345000000000000000000000"],
    [Infinity, "inf"],
    [-Infinity, "-inf"],
  ];
  for (const [value, rust] of cases) {
    it(`${String(value)} prints as ${rust}`, () => expect(rustNumberDisplay(value)).toBe(rust));
  }

  it("the probe's whole query is byte-equal", () => {
    const fields = [["f", null], ["g", null], ["h", null], ["i", null], ["n", null]] as const;
    expect(encodeQuery(fields, { f: 1e23, g: 1e-7, h: 0.1 + 0.2, i: -0, n: -42 })).toBe(
      "f=100000000000000000000000&g=0.0000001&h=0.30000000000000004&i=-0&n=-42",
    );
  });
});

describe("requests (fetch_with_headers_and_data / fetch_with_data)", () => {
  it("with auth: credentials included, X-CSRF from storage, JSON body with its Content-Type", async () => {
    const { client, sent } = setup(() => json(200, { id: JIG }));
    const req = { displayName: "x", language: "en", description: "", defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false } } as const;
    const answer = await client.withAuth("jig.Create", {}, req);
    expect(answer).toEqual({ ok: true, value: { id: JIG } });
    const [{ request, body }] = sent as [Recorded];
    expect(request.method).toBe("POST");
    expect(request.url).toBe(`${API}/v1/jig`);
    expect(request.credentials).toBe("include");
    expect(request.headers.get("X-CSRF")).toBe("csrf-token");
    expect(request.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(body ?? "")).toEqual(req);
  });

  it("without a stored token the header is sent empty (unwrap_or_default); no body means no Content-Type", async () => {
    const { client, sent } = setup(() => text(200, ""), { loadCsrf: () => undefined });
    await client.withAuth("jig.Publish", { jig_id: JIG });
    const [{ request, body }] = sent as [Recorded];
    expect(request.method).toBe("PUT");
    expect(request.url).toBe(`${API}/v1/jig/${JIG}/draft/publish`);
    expect(request.headers.get("X-CSRF")).toBe("");
    expect(request.headers.has("Content-Type")).toBe(false);
    expect(body).toBeNull();
  });

  it("a GET request goes into the query string; Some(()) of a POST is the JSON null body", async () => {
    const { client, sent } = setup(() => json(200, { jigs: [], pages: 0, totalJigCount: 0 }));
    await client.withAuth("jig.Browse", {}, queryFixtures["jig.Browse"].value);
    expect(sent[0]?.request.url).toBe(`${API}/v1/jig/browse?${queryFixtures["jig.Browse"].query}`);
    expect(sent[0]?.body).toBeNull();
  });

  it("half an emoji in a body is U+FFFD, as in a Rust String; a whole one and a written escape stay", async () => {
    const { client, sent } = setup(() => json(200, { id: JIG }));
    const settings = { direction: "ltr", scoring: false, dragAssist: false } as const;
    await client.withAuth("jig.Create", {}, { displayName: "ab\ud83d", language: "en", description: "\ude00 😀 \\ud83d", defaultPlayerSettings: settings });
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({ language: "en", defaultPlayerSettings: settings, displayName: "ab\ufffd", description: "\ufffd 😀 \\ud83d" });
  });

  it("LOCAL_API_AUTH_OVERRIDE switches with-auth to a bearer token (fetch.rs:118-120)", async () => {
    const { client, sent } = setup(() => text(200, ""), { authOverride: "tok" });
    await client.withAuth("jig.Publish", { jig_id: JIG });
    expect(sent[0]?.request.headers.get("Authorization")).toBe("Bearer tok");
    expect(sent[0]?.request.headers.has("X-CSRF")).toBe(false);
  });

  it("no auth: no credentials, no headers", async () => {
    const { client, sent } = setup(() => json(200, { jigs: [], pages: 0, totalJigCount: 0 }));
    await client.noAuth("jig.Browse", {});
    expect(sent[0]?.request.credentials).not.toBe("include");
    expect([...(sent[0]?.request.headers.keys() ?? [])]).toEqual([]);
    expect(sent[0]?.request.url).toBe(`${API}/v1/jig/browse`);
  });

  it("the pass of a student's JIG goes with the requests without auth, and only with them (fetch.rs:174-182)", async () => {
    const { client, sent } = setup(() => json(200, {}), { getJigPass: () => "P1" });
    await client.noAuth("jig.Browse", {});
    await client.withAuthStatus("jig.Browse", {});
    await client.withTokenStatus("tok", "jig.Browse", {});
    await client.noAuthWithCredentialsStatus("session.Create", {});
    await client.withBasicTokenStatus("a", "b", "session.Create", {});
    expect(sent.map(({ request }) => request.headers.get("x-jig-pass"))).toEqual(["P1", null, null, null, null]);
    expect(sent[0]?.request.credentials).not.toBe("include");
    expect([...(sent[0]?.request.headers.keys() ?? [])]).toEqual(["x-jig-pass"]);
  });

  it("basic token: Authorization Basic base64(user:password) of the UTF-8 bytes, credentials included", async () => {
    const { client, sent } = setup(() => json(200, { csrf: "c" }));
    await client.withBasicToken("ana@x.org", "pässword", "session.Create", {});
    expect(sent[0]?.request.headers.get("Authorization")).toBe(`Basic ${Buffer.from("ana@x.org:pässword").toString("base64")}`);
    expect(sent[0]?.request.credentials).toBe("include");
  });

  it("path parts are filled once each, in order, without escaping; Url parts are todo!()", () => {
    const env = { panic: (m: string): never => { throw new Crash(m); } };
    expect(fillPath(env, "module.GetDraft", { asset_type: "jig", module_id: JIG })).toBe(`/v1/jig/module/draft/${JIG}`);
    const urlPart = endpointKeys.find((k) => endpoints[k].pathParts.some((p) => p.format === "unimplemented"));
    if (urlPart !== undefined) expect(() => fillPath(env, urlPart as EndpointKey, {} as never)).toThrow(Crash);
  });
});

describe("responses (res_to_json, error_response_to_err)", () => {
  it("a `()` result reads an empty body as null and anything else as Parse (VerifyResetEmail's body)", async () => {
    expect(resIsUnit["jig.Publish"]).toBe(true);
    expect(await setup(() => text(200, "")).client.withAuth("jig.Publish", { jig_id: JIG })).toEqual({ ok: true, value: null });
    const { client } = setup(() => json(200, { email: "a@b.c" }));
    expect(await client.noAuth("user.VerifyResetEmail", {}, { pasetoToken: "t" })).toEqual({ ok: false, error: { kind: "Parse" } });
  });

  it("an empty 204 for a non-`()` result is Parse (VerifyEmail, flag emptySuccessBody)", async () => {
    const { client } = setup(() => text(204, ""));
    const answer = await client.noAuthWithCredentialsStatus("user.VerifyEmail", {}, { verify: { token: "t" } } as never).catch((e: unknown) => e);
    expect(answer).toBeInstanceOf(Crash);
  });

  it("error bodies decode as ApiError<E> or fail with Parse, as serde's untagged enum did (PB-AUD-013)", async () => {
    const legacyMessage = readFixture("api-error-legacy-message").value;
    // EmptyError swallows a {"message"} body ...
    expect(await setup(() => json(404, legacyMessage)).client.withAuthStatus("jig.Publish", { jig_id: JIG })).toEqual({
      result: { ok: false, error: { kind: "Response", error: legacyMessage } },
      status: 404,
    });
    // ... MetadataNotFound and AccountError do not read it: Parse.
    expect((await setup(() => json(400, legacyMessage)).client.withAuthStatus("jig.Create", {}, null as never)).result).toEqual({ ok: false, error: { kind: "Parse" } });
    // ConfigError is the second arm of ApiError.
    const config = readFixture("config-error-json").value;
    expect((await setup(() => json(400, config)).client.withAuthStatus("account.CreateSchoolAccount", {}, null as never)).result).toEqual({
      ok: false,
      error: { kind: "Response", error: config },
    });
    // Not JSON at all.
    expect((await setup(() => text(500, "oops")).client.withAuthStatus("jig.Publish", { jig_id: JIG })).result).toEqual({ ok: false, error: { kind: "Parse" } });
  });

  it("the error shapes accept every wire fixture of their type and refuse the forms the backend cannot read", () => {
    const files = fs.readdirSync(fixturesDir).map((f) => f.replace(/\.json$/, ""));
    const byType: Array<[string, string]> = [
      ["account-error-", "AccountError"],
      ["billing-error-", "BillingError"],
      ["config-error-", "ConfigError"],
      ["service-error-", "ServiceError"],
      ["metadata-not-found", "MetadataNotFound"],
      ["empty-error", "EmptyError"],
    ];
    let checked = 0;
    for (const [prefix, type] of byType) {
      const shape = shapes[type];
      expect(shape, type).toBeDefined();
      for (const name of files.filter((f) => f.startsWith(prefix))) {
        const fixture = readFixture(name);
        const readable = fixture.direction === "wire" || name === "config-error-json-wasm";
        expect(accepts(shape ?? { k: "null" }, fixture.value), name).toBe(readable);
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(30);
    expect(errShape["jig.Create"]).toEqual({ k: "ref", name: "MetadataNotFound" });
  });
});

describe("status side effects and failures", () => {
  for (const status of [401, 403]) {
    it(`${status}: redirects to /user/no-auth and the caller never resumes (PB-Q-_shared-chrome-12)`, async () => {
      const { client, redirect } = setup(() => json(status, {}));
      expect(await settledWithin(client.withAuth("jig.Publish", { jig_id: JIG }))).toBe(never);
      expect(redirect).toHaveBeenCalledTimes(1);
      const noAuth = setup(() => json(status, {}));
      expect(await settledWithin(noAuth.client.noAuth("jig.Browse", {}))).toBe(never);
      expect(noAuth.redirect).toHaveBeenCalledTimes(1);
    });
  }

  it("the _status helpers return the status without redirecting", async () => {
    const { client, redirect } = setup(() => json(401, {}));
    expect((await client.withAuthStatus("jig.Publish", { jig_id: JIG })).status).toBe(401);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("a connection failure is Connection with status 0 with auth, credentials or a password, and a crash without them (PB-AUD-012)", async () => {
    const offline = () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await setup(offline).client.withAuthStatus("jig.Publish", { jig_id: JIG })).toEqual({ result: { ok: false, error: { kind: "Connection" } }, status: 0 });
    expect(await setup(offline).client.noAuthWithCredentialsStatus("session.Create", {})).toEqual({ result: { ok: false, error: { kind: "Connection" } }, status: 0 });
    expect(await setup(offline).client.noAuthWithCredentials("session.Create", {})).toEqual({ ok: false, error: { kind: "Connection" } });
    await expect(setup(offline).client.noAuth("jig.Browse", {})).rejects.toBeInstanceOf(Crash);
    expect(await setup(offline).client.withBasicToken("a", "b", "session.Create", {})).toEqual({ ok: false, error: { kind: "Connection" } });
  });

  it("login helpers expect_ji an unreadable success body", async () => {
    const { client, expectMessages } = setup(() => text(200, "not json"));
    await expect(client.noAuthWithCredentials("session.Create", {})).rejects.toBeInstanceOf(Crash);
    await expect(client.withBasicToken("a", "b", "session.Create", {})).rejects.toBeInstanceOf(Crash);
    expect(expectMessages).toEqual(["couldn't deserialize ok in fetch", "couldn't deserialize ok in fetch"]);
  });

  it("abort: the token path reports Aborted; the CSRF path ignores the signal (PB-Q-_shared-chrome-10)", async () => {
    const abortingFetch = (_request: Request, init: RequestInit) =>
      init.signal?.aborted === true ? Promise.reject(new DOMException("aborted", "AbortError")) : Promise.resolve(text(200, ""));
    const controller = new AbortController();
    controller.abort();
    const token = setup(() => text(200, ""), { fetch: abortingFetch });
    expect(await token.client.withTokenStatusAbortable("t", controller.signal, "jig.Publish", { jig_id: JIG })).toBe(ABORTED);
    const csrf = setup(() => text(200, ""), { fetch: abortingFetch });
    expect(await csrf.client.withAuthAbortable(controller.signal, "jig.Publish", { jig_id: JIG })).toEqual({ ok: true, value: null });
  });
});

describe("a request that cannot be built takes the old error route (awsm_web returns an Err)", () => {
  const malformed = { apiUrl: "http://[bad host" };
  it("with auth: Connection with status 0, nothing sent", async () => {
    const { client, sent } = setup(() => text(200, ""), malformed);
    expect(await client.withAuthStatus("jig.Publish", { jig_id: JIG })).toEqual({ result: { ok: false, error: { kind: "Connection" } }, status: 0 });
    expect(sent).toHaveLength(0);
  });

  it("no auth: unwrap_ji (a crash), as for a network failure", async () => {
    await expect(setup(() => text(200, ""), malformed).client.noAuth("jig.Browse", {})).rejects.toBeInstanceOf(Crash);
  });

  it("a body JSON cannot write is the same Connection error", async () => {
    const { client } = setup(() => text(200, ""));
    const unwritable = { displayName: 1n } as never;
    expect((await client.withAuthStatus("jig.Create", {}, unwritable)).result).toEqual({ ok: false, error: { kind: "Connection" } });
  });

  it("upload: unwrap_ji on the Request constructor", async () => {
    const key = endpointKeys.find((k) => endpoints[k].flags.rawBody !== null && endpoints[k].reqIn === "none") as EndpointKey;
    const params = Object.fromEntries(endpoints[key].pathParts.map((p) => [p.name, JIG]));
    await expect(
      setup(() => text(200, ""), malformed).client.uploadFileWithAuthAbortable(key, params as never, new Blob(["x"]), undefined, null),
    ).rejects.toBeInstanceOf(Crash);
  });
});

describe("crashes are never caught by the client", () => {
  for (const crash of [new PanicError("panicked inside"), new UnwrapJiError("unwrap inside")]) {
    it(`a ${crash.constructor.name} thrown inside a fetch passes through the client's catch`, async () => {
      const crashingFetch = (): Promise<Response> => Promise.reject(crash);
      await expect(setup(() => text(200, ""), { fetch: crashingFetch }).client.withAuthStatus("jig.Publish", { jig_id: JIG })).rejects.toBe(crash);
    });
  }
});

describe("file upload (api_upload_file_with_auth_abortable)", () => {
  it("sends the query of a source for the AI Creator, which is no request of the contract", async () => {
    const { client, sent } = setup(() => json(200, {}));
    await client.uploadFileWithAuthAbortable("ai_creator.SourceFile", {}, new Blob(["x"]), { kind: "pdf", name: "My lesson & \u05d0.pdf" }, null);
    expect(sent[0]?.request.url).toMatch(/\/v1\/ai-creator\/source\/file\?name=My\+lesson\+%26\+%D7%90\.pdf&kind=pdf$/);
    expect(sent[0]?.request.method).toBe("POST");
  });

  it("keeps the query, sends the file with its type and the CSRF header, and reports every failure as Empty without redirecting", async () => {
    const key = endpointKeys.find((k) => endpoints[k].flags.rawBody !== null && endpoints[k].reqIn === "none");
    expect(key).toBeDefined();
    const k = key as EndpointKey;
    const params = Object.fromEntries(endpoints[k].pathParts.map((p) => [p.name, JIG]));
    const file = new Blob(["png"], { type: "image/png" });
    const ok = setup(() => text(200, ""));
    const answer = await ok.client.uploadFileWithAuthAbortable(k, params as never, file, undefined, null);
    expect(answer).toEqual({ result: resIsUnit[k] ? { ok: true, value: null } : { ok: false, error: { kind: "Empty" } }, status: 200 });
    expect(ok.sent[0]?.request.headers.get("Content-Type")).toBe("image/png");
    expect(ok.sent[0]?.request.headers.get("X-CSRF")).toBe("csrf-token");
    expect(ok.sent[0]?.request.credentials).toBe("include");
    const denied = setup(() => json(401, {}));
    expect(await denied.client.uploadFileWithAuthAbortable(k, params as never, file, undefined, null)).toEqual({ result: { ok: false, error: { kind: "Empty" } }, status: 401 });
    expect(denied.redirect).not.toHaveBeenCalled();
  });
});
