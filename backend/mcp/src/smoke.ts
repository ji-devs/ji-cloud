// Asks a running server of ours whether it works, without signing in: `task mcp:smoke`. GitHub does so after each deploy.
import { API_URL, MCP_URLS } from "./config";
import { REMOTE_TARGET } from "../../../frontend/src/lib/env";

const TRIES = 5;
const PAUSE = 5000;

const ask = (url: string, token?: string): Promise<Response> =>
  fetch(`${url}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(token !== undefined && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });

function expect(isRight: boolean, message: string): void {
  if (!isRight) throw new Error(message);
}

/** What an app does before anybody signs in. The wrong token also proves that the server reaches the API. */
async function check(url: string): Promise<void> {
  const unknown = await ask(url);
  expect(unknown.status === 401, `a request without a token got ${unknown.status} instead of 401`);
  const metadataUrl = /resource_metadata="([^"]+)"/.exec(unknown.headers.get("www-authenticate") ?? "")?.[1];
  expect(metadataUrl?.startsWith(url) === true, `the answer doesn't say where to sign in: ${metadataUrl}`);
  const metadata = await (await fetch(metadataUrl ?? "")).json();
  expect(metadata.resource === `${url}/mcp` && metadata.authorization_servers[0] === API_URL, `wrong details: ${JSON.stringify(metadata)}`);
  const wrong = await ask(url, "wrong");
  expect(wrong.status === 401, `a wrong token got ${wrong.status} instead of 401`);
}

async function works(url: string, tries: number): Promise<boolean> {
  for (let left = tries - 1; ; left -= 1) {
    try {
      await check(url);
      console.log(`${url} works`);
      return true;
    } catch (error) {
      console.log(`${url}: ${error instanceof Error ? `${error.message} ${error.cause ?? ""}` : String(error)}`);
      if (left <= 0) return false;
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
    }
  }
}

const api = await fetch(`${API_URL}/.well-known/oauth-authorization-server`);
if (!api.ok) throw new Error(`The API doesn't let apps in: ${api.status}`);

const urls: readonly string[] = MCP_URLS[REMOTE_TARGET];
const [own = "", always] = urls;
if (!(await works(always ?? own, TRIES))) {
  if (always !== undefined) console.log("If that says 403 or 404, the server isn't open to everybody yet, or not there: see backend/mcp/setup.sh");
  process.exitCode = 1;
}
if (always !== undefined && !(await works(own, 1))) console.log("Its own address doesn't work yet. backend/mcp/setup.sh and a DNS record make it.");
