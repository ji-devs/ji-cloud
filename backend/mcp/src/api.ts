// Our API, as the person who let the app in.
import {
  createClient,
  type EndpointKey,
  type FetchError,
  type MetadataResponse,
  type PathParams,
  type Req,
  type Res,
} from "../../../frontend/src/contract/index";
import { API_URL } from "./config";
import { ToolError } from "./errors";

/** Making a picture takes the longest. Apps wait about four minutes for a tool. */
const TIMEOUT_MS = 220_000;

const STR_UNREACHABLE = "Jigzi can't be reached right now. Try again in a minute.";
const STR_NOT_FOUND = "There is no such JIG, activity or Custom Activity in this person's account.";
const STR_JIG_LIMIT = "This person's plan allows no more JIGs. They can delete one, or see the plans at jigzi.org.";
const STR_SIGN_IN = "Jigzi doesn't accept this sign-in any more. The person has to connect again.";

const client = (token: string | undefined) =>
  createClient({
    apiUrl: API_URL,
    authOverride: token,
    loadCsrf: () => undefined,
    getJigPass: () => undefined,
    redirectToNoAuth: () => undefined,
    unwrapOkJi: (result) => {
      if (result.ok) return result.value;
      throw new Error("a request that can't be written");
    },
    panic: (message) => {
      throw new Error(message);
    },
    fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
  });

/** The API's own words, for an error that can be mended. */
function messageOf(error: FetchError<unknown>): string | undefined {
  if (error.kind !== "Response" || typeof error.error !== "object" || error.error === null) return undefined;
  const message: unknown = Reflect.get(error.error, "message");
  return typeof message === "string" && message !== "" ? message : undefined;
}

function explain(status: number, error: FetchError<unknown>): string {
  if (status === 401) return STR_SIGN_IN;
  if (status === 402) return STR_JIG_LIMIT;
  if (status === 404) return STR_NOT_FOUND;
  if (status === 0 || status >= 500) return STR_UNREACHABLE;
  return messageOf(error) ?? `Jigzi refused this (${status}).`;
}

export interface Api {
  call<K extends EndpointKey>(key: K, params: PathParams<K>, data?: Req<K>): Promise<Res<K>>;
}

export function createApi(agentToken: string): Api {
  const { withAuthStatus } = client(agentToken);
  return {
    call: async (key, params, data) => {
      const { result, status } = await withAuthStatus(key, params, data);
      if (result.ok) return result.value;
      if (status === 0 || status >= 500) console.error(JSON.stringify({ severity: "WARNING", message: `${key} failed`, status }));
      throw new ToolError(explain(status, result.error));
    },
  };
}

const METADATA_MS = 10 * 60_000;
let metadata: { readonly value: MetadataResponse; readonly until: number } | undefined;

/** Ages and affiliations by name. The same for everybody. */
export async function getMetadata(): Promise<MetadataResponse> {
  if (metadata !== undefined && metadata.until > Date.now()) return metadata.value;
  const { result } = await client(undefined).noAuthStatus("meta.Get", {});
  if (!result.ok) throw new ToolError(STR_UNREACHABLE);
  metadata = { value: result.value, until: Date.now() + METADATA_MS };
  return result.value;
}
