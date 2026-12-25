// The page's API client: the typed client of the contract bound to this build's API origin, the CSRF token
// in storage, the pass of a student's JIG, the crash helper and the /user/no-auth redirect.
//
// Owns: the one client instance every page and module uses. Consumers: all request code above lib.
// Cases: api.test.ts; every request case of the page and module matrices.
import { createClient, type Answer, type Client, type ClientEnv, type EndpointKey, type PathParams, type Req } from "../contract/index";
import { expectOkJi, panic, rethrowIfCrash, unwrapOkJi } from "./crash";
import { apiUrl, envVar, INJECTED_ENV, REMOTE_TARGET } from "./env";
import { getJigPass } from "./jig-pass";
import { redirectToNoAuth } from "./return-page";
import { loadCsrfToken } from "./storage";

export function createApiEnv(navigate: (href: string) => void = (href) => window.location.assign(href)): ClientEnv {
  return {
    apiUrl: apiUrl(REMOTE_TARGET),
    authOverride: envVar(INJECTED_ENV, "LOCAL_API_AUTH_OVERRIDE"),
    loadCsrf: loadCsrfToken,
    getJigPass,
    // Route::User(UserRoute::NoAuth).redirect() (frontend/apps/crates/utils/src/fetch.rs:507).
    redirectToNoAuth: (status) => redirectToNoAuth(status, navigate),
    unwrapOkJi,
    expectOkJi,
    panic,
    fetch: (request, init) => fetch(request, init),
  };
}

export const api: Client = createClient(createApiEnv());

/**
 * api_with_jig_pass (frontend/apps/crates/utils/src/fetch.rs:196-219): a request with the pass of a student's JIG, for a
 * page that was not opened with it. No credentials, no redirect on 401 and 403, and no crash without a connection.
 */
export async function apiWithJigPass<K extends EndpointKey>(pass: string, key: K, params: PathParams<K>, data?: Req<K>): Promise<Answer<K>> {
  const env = createApiEnv();
  let isConnected = true;
  const client = createClient({
    ...env,
    getJigPass: () => pass,
    fetch: async (request, init) => {
      try {
        return await env.fetch(request, init);
      } catch (error) {
        rethrowIfCrash(error);
        isConnected = false;
        return Response.error();
      }
    },
  });
  const { result } = await client.noAuthStatus(key, params, data);
  return isConnected ? result : { ok: false, error: { kind: "Connection" } };
}
