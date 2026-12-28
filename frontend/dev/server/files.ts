// Serves the files of one directory to any origin: the built bundles (server.ts) and the local media (media.ts).
// Cases: server.test.ts.
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".ogg": "audio/ogg",
  ".otf": "font/otf",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".wav": "audio/wav",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** The path of a request, decoded and without `..` steps; undefined: it cannot be read. */
export function pathnameOf(request: IncomingMessage): string | undefined {
  try {
    const pathname = decodeURIComponent(new URL(`http://localhost${request.url ?? "/"}`).pathname);
    return pathname.includes("\0") ? undefined : path.posix.normalize(pathname);
  } catch {
    return undefined;
  }
}

export interface Found {
  readonly file: string;
  readonly kind: "file" | "directory";
  readonly size: number;
}

/** What stands at `pathname` below `root`: a file, a directory, or nothing. */
export function find(root: string, pathname: string): Found | undefined {
  const base = path.resolve(root);
  const file = path.join(base, pathname);
  if (path.relative(base, file).split(path.sep)[0] === "..") return undefined;
  const stats = fs.statSync(file, { throwIfNoEntry: false });
  if (stats?.isDirectory() === true) return { file, kind: "directory", size: 0 };
  // "/home/js/index.js/" is no file.
  return stats?.isFile() === true && !pathname.endsWith("/") ? { file, kind: "file", size: stats.size } : undefined;
}

/** Sets the headers every answer has, and answers what is no read request. True: the request is answered. */
export function answerPreflight(request: IncomingMessage, response: ServerResponse): boolean {
  response.setHeader("access-control-allow-origin", "*");
  // A rebuild must show at the next load.
  response.setHeader("cache-control", "no-store");
  if (request.method === "GET" || request.method === "HEAD") return false;
  if (request.method === "OPTIONS") {
    response.setHeader("access-control-allow-methods", "GET,HEAD");
    const wanted = request.headers["access-control-request-headers"];
    if (wanted !== undefined) response.setHeader("access-control-allow-headers", wanted);
    response.writeHead(204).end();
  } else sendText(response, 405, "GET and HEAD only");
  return true;
}

export function sendText(response: ServerResponse, status: number, text: string, contentType = "text/plain; charset=utf-8"): void {
  response.writeHead(status, { "content-type": contentType }).end(text);
}

/** Sends a file, or the part of it a Range header names: Safari plays a sound or a video from ranges only. */
export function sendFile(request: IncomingMessage, response: ServerResponse, { file, size }: Found): void {
  const headers = { "content-type": CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "accept-ranges": "bytes" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? "");
  let first = 0;
  let last = size - 1;
  const isPart = range !== null && (range[1] !== "" || range[2] !== "");
  if (isPart) {
    if (range[1] === "") first = Math.max(0, size - Number(range[2]));
    else {
      first = Number(range[1]);
      if (range[2] !== "") last = Math.min(last, Number(range[2]));
    }
    if (first > last) {
      response.writeHead(416, { "content-range": `bytes */${size}` }).end();
      return;
    }
  }
  response.writeHead(isPart ? 206 : 200, { ...headers, "content-length": last - first + 1, ...(isPart ? { "content-range": `bytes ${first}-${last}/${size}` } : {}) });
  if (request.method === "HEAD" || size === 0) {
    response.end();
    return;
  }
  // A rebuild may delete the file between two reads: the connection ends, the server goes on.
  fs.createReadStream(file, { start: first, end: last })
    .on("error", () => response.destroy())
    .pipe(response);
}
