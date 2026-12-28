// The dev server's part of the developer page: which address gives what.
//
//   /                                  the list of the module kinds (page.ts)
//   /module/<kind>/<edit|play>/...     the document of that editor or player; Vite serves its code from src/entries
//   /asset/play/jig/<jig>/...          the JIG player, which an editor's preview step frames
//   /v1/...                            the API, from the catalog (api.ts)
//   /static/...                        the two files the build writes beside the bundles
//   /sample-uploads, /sample-legacy    stand-ins for the uploads host and the host of the old slides
//   /sample-media                      the media host with files of your own over it, only with JI_MEDIA_OVERLAY
//
// Consumer: vite.config.ts beside this file, which only `task modules:dev` loads. Cases: server.test.ts.
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import nodePath from "node:path";
import type { Plugin } from "vite";
import { answer } from "./api.ts";
import { CATALOG } from "./catalog.ts";
import { encodeMedia } from "./media.ts";
import { listHtml, moduleHtml } from "./page.ts";

export const UPLOADS_PATH = "/sample-uploads";
export const LEGACY_PATH = "/sample-legacy";
export const MEDIA_PATH = "/sample-media";

interface FileAnswer {
  readonly status: number;
  readonly contentType: string;
  readonly body: string | Buffer;
}

const fromFrontend = (file: string): Buffer => fs.readFileSync(new URL(`../../${file}`, import.meta.url));

const SAMPLE_MEDIA = "dev/modules/samples";
const sampleSound = (): FileAnswer => ({ status: 200, contentType: "audio/mpeg", body: fromFrontend(`${SAMPLE_MEDIA}/audio.mp3`) });

/** The host of the old slides (lib/path.ts legacyCdnUrl): a slide, its pictures as the fixture describes them, any sound. */
function legacyFile(path: string): FileAnswer | undefined {
  const match = /^\/transcode\/games\/([^/]+)\/(?:json\/slides\/[^/]+\.json|media\/slides\/[^/]+\/(.+))$/.exec(path);
  const legacy = CATALOG.find((entry) => entry.legacy !== undefined && entry.legacy.game === match?.[1])?.legacy;
  if (match === null || legacy === undefined) return undefined;
  const name = match[2];
  if (name === undefined) return { status: 200, contentType: "application/json", body: JSON.stringify(legacy.slide) };
  const spec = legacy.media[name];
  if (spec !== undefined) return { status: 200, ...encodeMedia(spec) };
  return name.endsWith(".mp3") ? sampleSound() : undefined;
}

/** Every file that is no module document and no API answer; undefined: there is none at this address. */
export function file(pathname: string): FileAnswer | undefined {
  if (pathname === "/") return { status: 200, contentType: "text/html; charset=utf-8", body: listHtml() };
  if (pathname === "/static/head.css") return { status: 200, contentType: "text/css", body: fromFrontend("src/ui/styles/tokens.css") };
  if (pathname === "/static/vmsg.wasm") return { status: 200, contentType: "application/wasm", body: fromFrontend("node_modules/vmsg/vmsg.wasm") };
  if (pathname.startsWith(`${LEGACY_PATH}/`)) return legacyFile(decodeURIComponent(pathname.slice(LEGACY_PATH.length)));
  if (pathname.startsWith(`${UPLOADS_PATH}/`)) {
    if (pathname.endsWith(".mp3")) return sampleSound();
    if (pathname.endsWith(".gif")) return { status: 200, contentType: "image/gif", body: fromFrontend(`${SAMPLE_MEDIA}/sticker.gif`) };
    if (pathname.endsWith(".png")) return { status: 200, contentType: "image/png", body: fromFrontend(`${SAMPLE_MEDIA}/sticker.png`) };
  }
  return undefined;
}

const OVERLAY_TYPES: Readonly<Record<string, string>> = {
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

/** A file of `directory`, which is laid out as the media host is; undefined: the media host has to answer. */
export function overlayFile(directory: string, pathname: string): FileAnswer | undefined {
  const path = nodePath.join(directory, nodePath.normalize(decodeURIComponent(pathname.slice(MEDIA_PATH.length))));
  const contentType = OVERLAY_TYPES[nodePath.extname(path)];
  return contentType !== undefined && fs.existsSync(path) ? { status: 200, contentType, body: fs.readFileSync(path) } : undefined;
}

/** The bundle of a module's address, or of the JIG player of one. */
export function bundleOf(pathname: string): string | undefined {
  if (pathname.startsWith("/asset/play/jig/")) return "asset/play";
  const match = /^\/(module\/([a-z-]+)\/(?:edit|play))\//.exec(pathname);
  return match !== null && CATALOG.some(({ slug }) => slug === match[2]) ? match[1] : undefined;
}

/** Undefined also for a file, which no answer looks at. */
async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  return text === "" || request.headers["content-type"]?.startsWith("application/json") !== true ? undefined : (JSON.parse(text) as unknown);
}

function send(response: ServerResponse, { status, contentType, body }: FileAnswer): void {
  response.writeHead(status, { "content-type": contentType, "cache-control": "no-store" }).end(body);
}

/**
 * `mediaOrigin`: the host of the interface's own pictures, sounds and fonts. The pages may send requests to it and to
 * this server only, so a save does not ask the screenshot service for a picture of a module that does not exist.
 * `overlay`: a directory of files to use before those of the media host, such as sounds that are not uploaded yet.
 */
export function modulePages(mediaOrigin: string, overlay?: string): Plugin {
  return {
    name: "ji-module-pages",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        const { pathname } = url;
        const respond = async (): Promise<void> => {
          if (pathname.startsWith("/v1/")) {
            const method = request.method ?? "GET";
            const found = answer(method, pathname, await readBody(request));
            if (found === undefined) server.config.logger.warn(`no sample answer for ${method} ${pathname}`);
            const { status, json } = found ?? { status: 501, json: { message: `the developer page does not answer ${method} ${pathname}` } };
            response.writeHead(status, { "content-type": "application/json" }).end(json === undefined ? undefined : JSON.stringify(json));
            return;
          }
          const bundle = bundleOf(pathname);
          if (bundle !== undefined) {
            response.setHeader("content-security-policy", `connect-src 'self' ws: ${mediaOrigin}`);
            send(response, { status: 200, contentType: "text/html; charset=utf-8", body: await server.transformIndexHtml(url.pathname, moduleHtml(bundle)) });
            return;
          }
          if (overlay !== undefined && pathname.startsWith(`${MEDIA_PATH}/`)) {
            const own = overlayFile(overlay, pathname);
            if (own !== undefined) return send(response, own);
            response.writeHead(302, { location: `${mediaOrigin}${pathname.slice(MEDIA_PATH.length)}` }).end();
            return;
          }
          const found = file(pathname);
          if (found !== undefined) return send(response, found);
          if ([UPLOADS_PATH, LEGACY_PATH].some((path) => pathname.startsWith(`${path}/`))) return send(response, { status: 404, contentType: "text/plain", body: "" });
          next();
        };
        respond().catch(next);
      });
    },
  };
}
