// The way of the students' pages to the API. Students sign in with a cookie. Browsers do not keep one that another site
// sets, such as the sandbox API for a page on localhost, so on the dev server these pages (the app `kids`) send
// their requests to it, and it passes them on.
//
// Consumers: server.ts, shell.ts. Cases: server.test.ts.
import http, { type IncomingMessage, type OutgoingHttpHeaders, type ServerResponse } from "node:http";
import https from "node:https";
import { sendText } from "./files.ts";

/** The path the requests begin with. */
const API_PROXY_PATH = "/local-api";

/** Headers of one connection, which do not belong to the next one. */
const HOP_BY_HOP = ["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade"];

export function isApiRequest(request: IncomingMessage): boolean {
  return request.url?.startsWith(`${API_PROXY_PATH}/`) === true;
}

/**
 * The script of a students' page that sends its API requests here instead. The bundle holds the address of the API, as
 * every other app does, and only the page of the dev server has this script.
 */
export function studentsApiScript(apiUrl: string): string {
  const api = JSON.stringify(`${apiUrl.replace(/\/+$/, "")}/`).replace(/</g, "\\u003c");
  return `<script>
        const api = ${api};
        const send = window.fetch;
        window.fetch = async (input, init) => {
            const request = new Request(input, init);
            if (!request.url.startsWith(api)) return send(request);
            const { method, headers, credentials, signal } = request;
            const body = method === "GET" || method === "HEAD" ? undefined : await request.blob();
            return send("${API_PROXY_PATH}/" + request.url.slice(api.length), { method, headers, credentials, signal, body });
        };
    </script>`;
}

/** Makes a cookie of the API one of localhost. */
export function localCookie(cookie: string): string {
  return cookie.replace(/;\s*(Domain=[^;]*|Secure)(?=;|$)/gi, "");
}

function passedOn(headers: IncomingMessage["headers"]): OutgoingHttpHeaders {
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !HOP_BY_HOP.includes(name)));
}

/** Sends the request on to `apiUrl`, and its answer back. */
export function proxyToApi(apiUrl: string, request: IncomingMessage, response: ServerResponse): void {
  // Joined as text: a URL made from a path that begins with "//" would name another host.
  const target = new URL(apiUrl.replace(/\/+$/, "") + (request.url ?? "").slice(API_PROXY_PATH.length));
  const { request: send } = target.protocol === "https:" ? https : http;
  const outgoing = send(target, { method: request.method, headers: { ...passedOn(request.headers), host: target.host } }, (answer) => {
    const headers = passedOn(answer.headers);
    const cookies = answer.headers["set-cookie"];
    if (cookies !== undefined) headers["set-cookie"] = cookies.map(localCookie);
    response.writeHead(answer.statusCode ?? 502, headers);
    answer.on("error", () => response.destroy()).pipe(response);
  });
  outgoing.on("error", (error) => {
    if (response.headersSent) response.destroy();
    else sendText(response, 502, `The API at ${target.origin} cannot be reached: ${error.message}\n`);
  });
  response.on("close", () => outgoing.destroy());
  request.pipe(outgoing);
}
