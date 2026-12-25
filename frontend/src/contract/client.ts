// The typed API client: the old request builder (frontend/apps/crates/utils/src/fetch.rs, the ApiEndpointExt
// methods and api_upload_file_with_auth_abortable) over the generated endpoint registry.
//
// Owns: URL, method, headers, credentials and body of every first-party request; reading success and error
// bodies into ApiResult; the 401/403 redirect to /user/no-auth after which the caller never resumes; and the
// old builder's own crash points (unwrap_ji on a network failure in the no-auth and basic-token helpers).
// Method, path parts, query, body, result and error types all come from the registry; there is no second
// schema. Consumers: lib/api (which supplies the environment) and, through it, every page and module.
// Cases: client.test.ts (request and response tests against the fixtures); every request case of the page
// and module matrices.
import { endpoints, type EndpointKey, type Endpoints } from "./generated/endpoints";
import type { ApiError } from "./generated/types";
import { errShape, queryFields, resIsUnit, shapes, type RawBodyQueries, type Shape } from "./client-meta";
import { rethrowIfCrash } from "./crash";
import { encodeQuery, field } from "./query";

/** A Rust Result as the TypeScript code carries it (shared with lib/crash). */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

/** FetchError<E> (fetch.rs:49-53). */
export type FetchError<E> = { kind: "Connection" } | { kind: "Parse" } | { kind: "Response"; error: ApiError<E> };

export type ApiResult<T, E> = Result<T, FetchError<E>>;

/** The answer of a `_status` helper: the result and the HTTP status (0 when no response arrived). */
export type WithStatus<T> = { result: T; status: number };

/** The `Err(IsAborted)` of the abortable helpers. */
export const ABORTED = { aborted: true } as const;
export type Aborted = typeof ABORTED;

export type Res<K extends EndpointKey> = Endpoints[K]["res"];
export type Err<K extends EndpointKey> = Endpoints[K]["err"];
export type PathParams<K extends EndpointKey> = Endpoints[K]["pathParams"];
/** The request; leaving it out is Rust's `None` (no body, no query), passing `null` for `()` is `Some(())`. */
export type Req<K extends EndpointKey> = Endpoints[K]["req"];
/** The query of an upload: the request of the endpoint, or what the contract names apart because `Req` is `()`. */
export type UploadQuery<K extends EndpointKey> = K extends keyof RawBodyQueries ? RawBodyQueries[K] : Req<K>;
export type Answer<K extends EndpointKey> = ApiResult<Res<K>, Err<K>>;

/** awsm_web's Error::Empty: the only failure api_upload_file_with_auth_abortable reports. */
export type UploadError = { kind: "Empty" };

/** What the client needs from the page (lib/api supplies it; tests supply doubles). */
export interface ClientEnv {
  /** RemoteTarget::api_url of this build. */
  readonly apiUrl: string;
  /** LOCAL_API_AUTH_OVERRIDE: when set, the with-auth helpers send it as a bearer token instead of X-CSRF. */
  readonly authOverride: string | undefined;
  /** localStorage["X-CSRF"], or undefined when it is not there (storage.rs load_csrf_token). */
  loadCsrf(): string | undefined;
  /** The pass a student's JIG was opened with, or undefined (lib/jig-pass). */
  getJigPass(): string | undefined;
  /** Route::User(UserRoute::NoAuth).redirect(): a full navigation to /user/no-auth after a 401 or 403. */
  redirectToNoAuth(status: number): void;
  /** The build's unwrap_ji/expect_ji on a Result (lib/crash). */
  unwrapOkJi<T, E>(result: Result<T, E>): T;
  expectOkJi<T, E>(result: Result<T, E>, message: string): T;
  /** panic!/todo!: throws PanicError; what it does to the page is the build's panic mode (lib/crash plainPanic). */
  panic(message: string): never;
  fetch(request: Request, init: RequestInit): Promise<Response>;
}

/** External contract: the header name the backend reads the CSRF token from (shared/rust domain::auth). */
export const CSRF_HEADER_NAME = "X-CSRF";

/** External contract: the header name the backend reads the pass of a student's JIG from (shared/rust/src/domain/student.rs:168). */
const JIG_PASS_HEADER = "x-jig-pass";

/** fetch.rs:46. */
const DESERIALIZE_OK = "couldn't deserialize ok in fetch";

// ---------- decoding ----------

/** Whether serde would accept `value` for `shape` (no unknown-field denial, Option fields may be missing). */
export function accepts(shape: Shape, value: unknown): boolean {
  switch (shape.k) {
    case "str":
      return typeof value === "string";
    case "num":
      return typeof value === "number";
    case "bool":
      return typeof value === "boolean";
    case "null":
      return value === null;
    case "any":
      return true;
    case "anyObject":
      return typeof value === "object" && value !== null;
    case "lit":
      return value === shape.v;
    case "array":
      return Array.isArray(value) && value.every((item: unknown) => accepts(shape.of, item));
    case "struct":
      if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
      return shape.fields.every(([name, inner, optional]) => {
        const present = Object.prototype.hasOwnProperty.call(value, name);
        return present ? accepts(inner, field(value, name)) : optional;
      });
    case "tagged":
      if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
      return Object.keys(value).length === 1 && Object.prototype.hasOwnProperty.call(value, shape.tag) && accepts(shape.of, field(value, shape.tag));
    case "union":
      return shape.of.some((inner) => accepts(inner, value));
    case "ref": {
      const named = shapes[shape.name];
      return named !== undefined && accepts(named, value);
    }
  }
}

function parseJson(text: string): Result<unknown, null> {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error: null };
  }
}

/** res_to_json for the success body (fetch.rs:350-364): `()` reads an empty body as null and nothing else. */
async function readOk<K extends EndpointKey>(key: K, response: Response): Promise<Answer<K>> {
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error: { kind: "Parse" } };
  }
  const unit = resIsUnit[key];
  if (unit && text === "") text = "null";
  const parsed = parseJson(text);
  if (!parsed.ok || (unit && parsed.value !== null)) return { ok: false, error: { kind: "Parse" } };
  // The registry is generated from the same Rust types the backend serializes; the body is trusted to match
  // `Res` (the old client's serde check only failed on the flagged irregular bodies, handled above).
  return { ok: true, value: parsed.value as Res<K> };
}

/** res_to_json::<ApiError<E>> then error_response_to_err (fetch.rs:140-142, 367-379): always an Err. */
async function readErr<K extends EndpointKey>(key: K, response: Response): Promise<Answer<K>> {
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error: { kind: "Parse" } };
  }
  const parsed = parseJson(text);
  // ApiError is untagged: E first, then ConfigError. Legacy behavior: a body neither accepts is Parse, and
  // EmptyError accepts any object, so a {"message"} body is swallowed (fetch.rs:350, PB-AUD-013).
  const config = shapes["ConfigError"];
  if (!parsed.ok || !(accepts(errShape[key], parsed.value) || (config !== undefined && accepts(config, parsed.value)))) {
    return { ok: false, error: { kind: "Parse" } };
  }
  return { ok: false, error: { kind: "Response", error: parsed.value as ApiError<Err<K>> } };
}

async function read<K extends EndpointKey>(key: K, response: Response): Promise<Answer<K>> {
  return response.ok ? readOk(key, response) : readErr(key, response);
}

// ---------- requests ----------

/** PathParts::get_filled: each placeholder replaced once, in order, without escaping (shared/macros). */
export function fillPath<K extends EndpointKey>(env: Pick<ClientEnv, "panic">, key: K, params: PathParams<K>): string {
  const meta = endpoints[key];
  let path: string = meta.path;
  for (const part of meta.pathParts as ReadonlyArray<{ name: string; format: string }>) {
    // PathPart for url::Url is todo!() (shared/rust/src/api/endpoints.rs:115-119).
    if (part.format === "unimplemented") env.panic("not yet implemented");
    const value = String(field(params, part.name));
    path = path.replace(`{${part.name}}`, () => value);
  }
  return path;
}

/** api_get_query (fetch.rs:482-499): a GET puts the request in the query string, anything else in the body. */
export function requestUrl<K extends EndpointKey>(env: Pick<ClientEnv, "apiUrl" | "panic" | "unwrapOkJi">, key: K, params: PathParams<K>, data: Req<K> | undefined): { url: string; body: Req<K> | undefined } {
  const base = `${env.apiUrl}${fillPath(env, key, params)}`;
  if (endpoints[key].method !== "GET") return { url: base, body: data };
  if (data === undefined) return { url: base, body: undefined };
  const fields = queryFields[key];
  // serde_qs cannot write a request that is not a struct (`()` included): its error is unwrap_ji'd.
  const query = env.unwrapOkJi<string, string>(
    fields !== undefined && typeof data === "object" && data !== null
      ? { ok: true, value: encodeQuery(fields, data) }
      : { ok: false, error: "tried to serialize a value before serializing key" },
  );
  return { url: `${base}?${query}`, body: undefined };
}

/**
 * serde_json's text of a body. A Rust String cannot hold half a surrogate pair (half an emoji, which one press of a
 * delete key can leave), so the old client always sent U+FFFD there; the API refuses the half with a 400.
 */
function bodyText(body: unknown): string {
  return JSON.stringify(body, (_key, value: unknown) => (typeof value === "string" ? value.replace(/\p{Surrogate}/gu, "\ufffd") : value));
}

/** fetch_with_headers_and_data / fetch_with_data (awsm_web loaders/fetch.rs): JSON body with its Content-Type. */
function buildRequest(method: string, url: string, credentials: boolean, headers: ReadonlyArray<readonly [string, string]>, body: unknown): Request {
  const init: RequestInit = { method };
  if (credentials) init.credentials = "include";
  if (body !== undefined) init.body = bodyText(body);
  const request = new Request(url, init);
  if (body !== undefined) request.headers.set("Content-Type", "application/json");
  for (const [name, value] of headers) request.headers.set(name, value);
  return request;
}

export function isAborted(answer: object): answer is Aborted {
  return "aborted" in answer && answer.aborted === true;
}

function isAbort(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

export type Client = ReturnType<typeof createClient>;

export function createClient(env: ClientEnv) {
  const send = async <K extends EndpointKey>(
    key: K,
    params: PathParams<K>,
    data: Req<K> | undefined,
    credentials: boolean,
    headers: ReadonlyArray<readonly [string, string]>,
    signal: AbortSignal | null,
  ): Promise<Result<Response, unknown>> => {
    const { url, body } = requestUrl(env, key, params, data);
    try {
      // Building the request fails like the fetch itself: awsm_web's fetch_with_*_data returns an Err for a
      // URL the Request constructor rejects or a body serde_json cannot write, and that Err takes the same
      // Connection or unwrap_ji route as a network failure (awsm_web loaders/fetch.rs; fetch.rs:146-152, 174-182).
      const request = buildRequest(endpoints[key].method, url, credentials, headers, body);
      return { ok: true, value: await env.fetch(request, signal === null ? {} : { signal }) };
    } catch (error) {
      rethrowIfCrash(error);
      return { ok: false, error };
    }
  };

  /** side_effect_status_code (fetch.rs:503-515): 401 and 403 navigate away and the caller never resumes. */
  const sideEffect = async (status: number): Promise<void> => {
    if (status === 401 || status === 403) {
      env.redirectToNoAuth(status);
      // Legacy behavior: the awaiting task is parked forever (fetch.rs:506-515, PB-Q-_shared-chrome-12).
      await new Promise<never>(() => undefined);
    }
  };

  /** Responses of the helpers that keep a connection failure as an error (with auth, with token). */
  const settle = async <K extends EndpointKey>(key: K, sent: Result<Response, unknown>): Promise<Aborted | WithStatus<Answer<K>>> => {
    if (!sent.ok) return isAbort(sent.error) ? ABORTED : { result: { ok: false, error: { kind: "Connection" } }, status: 0 };
    return { result: await read(key, sent.value), status: sent.value.status };
  };

  /** Responses of the helpers that unwrap_ji the fetch (fetch.rs:174-182, 323-331, PB-AUD-012). */
  const unwrapSent = (sent: Result<Response, unknown>): Response => env.unwrapOkJi(sent);

  const withTokenStatusAbortable = async <K extends EndpointKey>(token: string, signal: AbortSignal | null, key: K, params: PathParams<K>, data?: Req<K>) =>
    settle(key, await send(key, params, data, true, [["Authorization", `Bearer ${token}`]], signal));

  const withAuthStatusAbortable = async <K extends EndpointKey>(signal: AbortSignal | null, key: K, params: PathParams<K>, data?: Req<K>): Promise<Aborted | WithStatus<Answer<K>>> => {
    if (env.authOverride !== undefined) return withTokenStatusAbortable(env.authOverride, signal, key, params, data);
    const csrf = env.loadCsrf() ?? "";
    // Legacy behavior: the CSRF path never passes the abort signal on, so aborting has no effect
    // (fetch.rs:113-154, PB-Q-_shared-chrome-10).
    return settle(key, await send(key, params, data, true, [[CSRF_HEADER_NAME, csrf]], null));
  };

  // The non-abortable helpers unwrap_ji the abortable answer (fetch.rs:98, 215); without a signal it is
  // never Aborted.
  const notAborted = <T extends object>(answer: Aborted | T): T =>
    isAborted(answer) ? env.unwrapOkJi<T, Aborted>({ ok: false, error: ABORTED }) : answer;

  const withAuthStatus = async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>) => notAborted(await withAuthStatusAbortable(null, key, params, data));
  const withTokenStatus = async <K extends EndpointKey>(token: string, key: K, params: PathParams<K>, data?: Req<K>) => notAborted(await withTokenStatusAbortable(token, null, key, params, data));

  const noAuthStatus = async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>): Promise<WithStatus<Answer<K>>> => {
    const pass = env.getJigPass();
    const response = unwrapSent(await send(key, params, data, false, pass === undefined ? [] : [[JIG_PASS_HEADER, pass]], null));
    return { result: await read(key, response), status: response.status };
  };

  /** No connection. */
  const NOT_SENT = { result: { ok: false, error: { kind: "Connection" } }, status: 0 } as const;

  /** The login helpers: an unreadable success body is expect_ji'd (fetch.rs:284-288, 335-339). */
  const strictStatus = async <K extends EndpointKey>(key: K, response: Response): Promise<WithStatus<Answer<K>>> => {
    if (!response.ok) return { result: await readErr(key, response), status: response.status };
    const value = env.expectOkJi<Res<K>, FetchError<Err<K>>>(await readOk(key, response), DESERIALIZE_OK);
    return { result: { ok: true, value }, status: response.status };
  };

  const noAuthWithCredentialsStatus = async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>): Promise<WithStatus<Answer<K>>> => {
    const sent = await send(key, params, data, true, [], null);
    if (!sent.ok) return NOT_SENT;
    return strictStatus(key, sent.value);
  };

  const withBasicTokenStatus = async <K extends EndpointKey>(userId: string, password: string, key: K, params: PathParams<K>, data?: Req<K>): Promise<WithStatus<Answer<K>>> => {
    const basic = `Basic ${base64Utf8(`${userId}:${password}`)}`;
    const sent = await send(key, params, data, true, [["Authorization", basic]], null);
    if (!sent.ok) return NOT_SENT;
    return strictStatus(key, sent.value);
  };

  const thenSideEffect = async <T>(answer: WithStatus<T>): Promise<T> => {
    await sideEffect(answer.status);
    return answer.result;
  };

  return {
    /** api_with_auth */
    withAuth: async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>) => thenSideEffect(await withAuthStatus(key, params, data)),
    /** api_with_auth_status: no redirect on 401/403 */
    withAuthStatus,
    /** api_with_auth_abortable */
    withAuthAbortable: async <K extends EndpointKey>(signal: AbortSignal | null, key: K, params: PathParams<K>, data?: Req<K>): Promise<Aborted | Answer<K>> => {
      const answer = await withAuthStatusAbortable(signal, key, params, data);
      if (isAborted(answer)) return answer;
      return thenSideEffect(answer);
    },
    /** api_with_auth_status_abortable */
    withAuthStatusAbortable,
    /** api_no_auth */
    noAuth: async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>) => thenSideEffect(await noAuthStatus(key, params, data)),
    /** api_no_auth_status */
    noAuthStatus,
    /** api_with_token */
    withToken: async <K extends EndpointKey>(token: string, key: K, params: PathParams<K>, data?: Req<K>) => thenSideEffect(await withTokenStatus(token, key, params, data)),
    /** api_with_token_status */
    withTokenStatus,
    /** api_with_token_status_abortable */
    withTokenStatusAbortable,
    /** api_no_auth_with_credentials */
    noAuthWithCredentials: async <K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>) => thenSideEffect(await noAuthWithCredentialsStatus(key, params, data)),
    /** api_no_auth_with_credentials_status */
    noAuthWithCredentialsStatus,
    /** api_with_basic_token */
    withBasicToken: async <K extends EndpointKey>(userId: string, password: string, key: K, params: PathParams<K>, data?: Req<K>) =>
      thenSideEffect(await withBasicTokenStatus(userId, password, key, params, data)),
    /** api_with_basic_token_status */
    withBasicTokenStatus,
    /** api_upload_file_with_auth_abortable (fetch.rs:397-476): no 401/403 side effect, every failure is Empty. */
    uploadFileWithAuthAbortable: async <K extends EndpointKey>(
      key: K,
      params: PathParams<K>,
      file: Blob,
      query: UploadQuery<K> | undefined,
      signal: AbortSignal | null,
    ): Promise<Aborted | WithStatus<Result<Res<K>, UploadError>>> => {
      const fields = queryFields[key];
      const qs = typeof query !== "object" || query === null || fields === undefined ? undefined : encodeQuery(fields, query);
      // Legacy behavior: for every method the query string is kept, and the non-GET "rebuild" splits at "?"
      // and joins with "?" again, which changes nothing (fetch.rs:408-415, PB-Q-_shared-chrome-13).
      const url = `${env.apiUrl}${fillPath(env, key, params)}${qs === undefined ? "" : `?${qs}`}`;
      const init: RequestInit = { method: endpoints[key].method, credentials: "include", body: file };
      // Request::new_with_str_and_init and every header set are unwrap_ji'd (fetch.rs:427-445).
      const built = ((): Result<Request, unknown> => {
        try {
          const request = new Request(url, init);
          if (env.authOverride !== undefined) request.headers.set("Authorization", `Bearer ${env.authOverride}`);
          else request.headers.set(CSRF_HEADER_NAME, env.loadCsrf() ?? "");
          if (file.type !== "") request.headers.set("Content-Type", file.type);
          return { ok: true, value: request };
        } catch (error) {
          rethrowIfCrash(error);
          return { ok: false, error };
        }
      })();
      const request = env.unwrapOkJi(built);
      let response: Response;
      try {
        response = await env.fetch(request, signal === null ? {} : { signal });
      } catch (error) {
        rethrowIfCrash(error);
        if (signal?.aborted === true) return ABORTED;
        return { result: { ok: false, error: { kind: "Empty" } }, status: 0 };
      }
      if (!response.ok) return { result: { ok: false, error: { kind: "Empty" } }, status: response.status };
      let text: string;
      try {
        text = await response.text();
      } catch (error) {
        rethrowIfCrash(error);
        return { result: { ok: false, error: { kind: "Empty" } }, status: response.status };
      }
      if (resIsUnit[key] && text === "") text = "null";
      const parsed = parseJson(text);
      return parsed.ok
        ? { result: { ok: true, value: parsed.value as Res<K> }, status: response.status }
        : { result: { ok: false, error: { kind: "Empty" } }, status: response.status };
    },
  };
}

/** base64::encode of the UTF-8 bytes (fetch.rs:318). */
function base64Utf8(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
