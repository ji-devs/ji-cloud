// Who is asking. The app's token is only good for the API's exchange, which answers with one for the agent routes.
import { createHash } from "node:crypto";
import { OAuthError, OAuthErrorCode, requireBearerAuth, type AuthInfo } from "@modelcontextprotocol/server";
import { API_URL } from "./config";
import { logError } from "./errors";

/** Fetched again this long before it runs out, so that a slow tool still finishes. */
const EARLY_MS = 5 * 60_000;
const MOST_KEPT = 5_000;
const TIMEOUT_MS = 8_000;

interface Kept {
  readonly agentToken: string;
  readonly until: number;
}

/** By a hash of the app's token. The API looks at each request again, so access that the person ended ends at once. */
const kept = new Map<string, Kept>();

async function exchange(token: string): Promise<Kept> {
  const response = await fetch(`${API_URL}/v1/oauth/exchange`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401) throw new OAuthError(OAuthErrorCode.InvalidToken, "Connect to Jigzi again");
  if (!response.ok) throw new Error(`the exchange of a token failed with ${response.status}`);
  const body: unknown = await response.json();
  const [agentToken, expiresIn] = ["token", "expires_in"].map((name): unknown => Reflect.get(Object(body), name));
  if (typeof agentToken !== "string" || typeof expiresIn !== "number") throw new Error("the exchange of a token gave none");
  return { agentToken, until: Date.now() + expiresIn * 1000 };
}

async function verifyAccessToken(token: string): Promise<AuthInfo> {
  const key = createHash("sha256").update(token).digest("base64");
  let found = kept.get(key);
  if (found === undefined || found.until - EARLY_MS < Date.now()) {
    found = await exchange(token).catch((error: unknown) => {
      if (!(error instanceof OAuthError)) logError("signing in", error);
      throw error;
    });
    const oldest = kept.keys().next();
    if (kept.size >= MOST_KEPT && !oldest.done) kept.delete(oldest.value);
    kept.set(key, found);
  }
  // `token` is what the tools send to the API.
  return { token: found.agentToken, clientId: "", scopes: [], expiresAt: Math.floor(found.until / 1000) };
}

/** Gives who is asking, or the answer that sends the app to sign in. */
export function authenticate(request: Request, resourceMetadataUrl: string): Promise<AuthInfo | Response> {
  return requireBearerAuth({ verifier: { verifyAccessToken }, resourceMetadataUrl })(request);
}
