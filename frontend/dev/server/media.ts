// The local media servers (task frontend:media-server, and MEDIA=true with frontend:dev): a copy of the media folder
// and, when it is set, one of the old slides, in place of media.jigzi.org and legacy.jigzi.org. The root .env names the
// folders and the ports; Task loads it. Cases: server.test.ts.
import fs from "node:fs";
import type { RequestListener } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { answerPreflight, find, pathnameOf, sendFile, sendText } from "./files.ts";
import { listen, portFrom, run } from "./listen.ts";

const escapeHtml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function listingHtml(directory: string, pathname: string): string {
  const names = fs
    .readdirSync(directory, { withFileTypes: true })
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
    .sort((a, b) => a.localeCompare(b));
  const base = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const link = (name: string): string => `<li><a href="${escapeHtml(encodeURI(base + name).replace(/[?#]/g, encodeURIComponent))}">${escapeHtml(name)}</a></li>`;
  return `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>${escapeHtml(base)}</title>\n<h1>${escapeHtml(base)}</h1>\n<ul>\n${[...(base === "/" ? [] : ["../"]), ...names].map(link).join("\n")}\n</ul>\n`;
}

/** The files of a folder, and a list of links for a folder in it that has no index.html. */
export function mediaHandler(root: string): RequestListener {
  return (request, response) => {
    if (answerPreflight(request, response)) return;
    const pathname = pathnameOf(request);
    const found = pathname === undefined ? undefined : find(root, pathname);
    if (pathname === undefined || found === undefined) return sendText(response, 404, "Not found\n");
    if (found.kind === "file") return sendFile(request, response, found);
    // The links of a page or a list are relative to its folder.
    if (!pathname.endsWith("/")) return void response.writeHead(301, { location: `${new URL(`http://localhost${request.url ?? "/"}`).pathname.replace(/^\/+/, "/")}/` }).end();
    const index = find(found.file, "/index.html");
    if (index?.kind === "file") return sendFile(request, response, index);
    sendText(response, 200, listingHtml(found.file, pathname), "text/html; charset=utf-8");
  };
}

async function serve(name: string, dirKey: string, portKey: string): Promise<void> {
  const root = path.resolve(process.env[dirKey] ?? "");
  const port = portFrom(portKey);
  if (!fs.existsSync(root)) throw new Error(`${name}: ${dirKey} in .env names a folder that does not exist: ${root}`);
  await listen(port, mediaHandler(root));
  console.log(`${name}: http://localhost:${port}/ (${root})`);
}

const isSet = (key: string): boolean => (process.env[key] ?? "") !== "";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run(async () => {
    for (const key of ["LOCAL_CDN_MEDIA_DIR", "LOCAL_CDN_MEDIA_PORT"]) if (!isSet(key)) throw new Error(`Local media server: set ${key} in .env`);
    await serve("Local media", "LOCAL_CDN_MEDIA_DIR", "LOCAL_CDN_MEDIA_PORT");
    // Few people have the old slides, and a shared .env may name somebody else's folder: the media go on without them.
    if (!isSet("LOCAL_CDN_LEGACY_DIR") || !isSet("LOCAL_CDN_LEGACY_PORT")) return;
    await serve("Local legacy slides", "LOCAL_CDN_LEGACY_DIR", "LOCAL_CDN_LEGACY_PORT").catch((error: unknown) => console.warn(error instanceof Error ? error.message : error));
  });
}
