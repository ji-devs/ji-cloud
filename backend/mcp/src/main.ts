// The HTTP side of the MCP server: signing in, and handing each request to the tools.
//
// See documentation/docs/architecture/how-it-runs/mcp.md.
import { createServer } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { authenticate } from "./auth";
import { API_URL, ownUrl } from "./config";
import { logError } from "./errors";
import { createMcpServer } from "./server";

const MCP_PATH = "/mcp";
const METADATA_PATH = "/.well-known/oauth-protected-resource";
const DOCS_URL = "https://ji-devs.github.io/ji-cloud/book/architecture/how-it-runs/mcp/";
const DEFAULT_PORT = 4113;

const handler = createMcpHandler(({ authInfo }) => createMcpServer(authInfo?.token ?? ""), {
  onerror: (error) => logError("mcp", error),
});

/** The apps that run in a browser read these answers from another site. No cookie counts here, so any site may. */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Mcp-Method, Mcp-Name, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

/** RFC 9728: tells the app where to sign in. */
const resourceMetadata = (url: string): Response =>
  Response.json({
    resource: `${url}${MCP_PATH}`,
    authorization_servers: [API_URL],
    bearer_methods_supported: ["header"],
    resource_name: "Jigzi",
    resource_documentation: DOCS_URL,
  });

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const url = ownUrl(request.headers.get("host"));
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  if (pathname === METADATA_PATH || pathname === `${METADATA_PATH}${MCP_PATH}`) return resourceMetadata(url);
  if (pathname === "/") return Response.redirect(DOCS_URL, 302);
  if (pathname !== MCP_PATH) return new Response("Not found", { status: 404 });
  const auth = await authenticate(request, `${url}${METADATA_PATH}${MCP_PATH}`);
  return auth instanceof Response ? auth : handler.fetch(request, { authInfo: auth });
}

const node = toNodeHandler({
  fetch: async (request: Request) => {
    const response = await answer(request);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(CORS)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  },
});

const server = createServer((request, response) => {
  const { method = "GET", url = "/" } = request;
  void node(Object.assign(request, { method, url }), response);
});
server.listen(Number(process.env["PORT"] ?? DEFAULT_PORT));

// Cloud Run says so before it stops an instance
process.once("SIGTERM", () => {
  server.close(() => process.exit(0));
});
