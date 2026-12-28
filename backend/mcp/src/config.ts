// Where this server runs, and what it talks to. The hosts of the API and the site are the
// frontend's (lib/env.ts), which a test there compares with shared/rust/src/config.rs.
import { apiUrl, REMOTE_TARGET, screenshotUrl } from "../../../frontend/src/lib/env";

/**
 * RemoteTarget::mcp_urls of shared/rust/src/config.rs: the addresses of this server. The first is the one to show. The
 * second always works, because Google gives it, also before the first is set up. config.test.ts compares them.
 */
export const MCP_URLS = {
  local: ["http://localhost:4113"],
  sandbox: ["https://mcp.sandbox.jigzi.org", "https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app"],
  release: ["https://mcp.jigzi.org", "https://ji-cloud-mcp-zkhkelxlzq-ew.a.run.app"],
} as const;

if (!Object.hasOwn(MCP_URLS, REMOTE_TARGET)) throw new Error("Set JI_TARGET to local, sandbox or release");

export const API_URL = apiUrl(REMOTE_TARGET);
export const SCREENSHOT_URL = screenshotUrl(REMOTE_TARGET);

/** The sandbox site asks everybody for this name, with no password. It keeps search engines out, not people. */
export const SITE_LOGIN = REMOTE_TARGET === "sandbox" ? { user: "jigzi", password: "" } : undefined;

/** The address that an app used, if it's one of ours, or else the one to show. */
export function ownUrl(host: string | null): string {
  const urls: readonly string[] = MCP_URLS[REMOTE_TARGET];
  return urls.find((url) => new URL(url).host === host) ?? urls[0] ?? "";
}
