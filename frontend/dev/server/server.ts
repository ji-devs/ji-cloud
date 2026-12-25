// The dev server of the built bundles (tasks frontend:dev, frontend:dev:iframe and frontend:bundles:serve). It serves
// the build output and builds nothing.
//
//   /<app>/js/..., /static/...   the files of the build, also for the local pages server and for the other port
//   /__reload/<app>              see reload.ts
//   /local-api/...              the API, for the students' pages (api-proxy.ts)
//   any other path               the page (shell.ts) of the app whose bundle path the path begins with, `home` otherwise
//
// Any app that is built can be opened, whichever app the task was started with. Cases: server.test.ts.
import fs from "node:fs";
import type { RequestListener, Server } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverBundles } from "../../build-utils/bundles.mjs";
import { isApiRequest, proxyToApi } from "./api-proxy.ts";
import { answerPreflight, find, pathnameOf, sendFile, sendText } from "./files.ts";
import { listen, portFrom, run } from "./listen.ts";
import { watchBuilds } from "./reload.ts";
import { shellHtml } from "./shell.ts";

const FRONTEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DEFAULT_APP = "home";
/** The API of a build without LOCAL_API_URL (src/lib/env.ts apiUrl). */
const DEFAULT_API_URL = "http://localhost:8080";

/** The app a path belongs to. */
export function appOf(pathname: string, apps: readonly string[]): string {
  return apps.find((app) => pathname === `/${app}` || pathname.startsWith(`/${app}/`)) ?? DEFAULT_APP;
}

const notBuilt = (app: string): string =>
  `The app ${app} is not built.\n\nBuild it once:                 task frontend:bundles TARGET=local ONLY=${app}\nOr run it, with rebuilds:      task frontend:dev APP=${app}   (or frontend:dev:iframe)\n`;

export function requestHandler(dir: string, apps: readonly string[], apiUrl: string = DEFAULT_API_URL): RequestListener {
  return (request, response) => {
    if (isApiRequest(request)) return proxyToApi(apiUrl, request, response);
    if (answerPreflight(request, response)) return;
    const pathname = pathnameOf(request);
    if (pathname === undefined) return sendText(response, 400, "This address cannot be read.");
    const found = find(dir, pathname);
    if (found?.kind === "file") return sendFile(request, response, found);
    const app = appOf(pathname, apps);
    const isBuilt = fs.existsSync(path.join(dir, app, "js/index.js"));
    // A build file that is missing is an error to show, not a page: a browser would report the page as a broken script.
    if (pathname.startsWith("/static/") || pathname.startsWith(`/${app}/js/`)) return sendText(response, 404, isBuilt ? `No file ${pathname} in the build.\n` : notBuilt(app));
    if (!isBuilt) return sendText(response, 404, notBuilt(app));
    sendText(response, 200, shellHtml(app, apiUrl), "text/html; charset=utf-8");
  };
}

export async function serveBundles(dir: string, apps: readonly string[], port: number, apiUrl?: string): Promise<{ readonly servers: Server[]; readonly close: () => void }> {
  fs.mkdirSync(dir, { recursive: true });
  const servers = await listen(port, requestHandler(dir, apps, apiUrl));
  const reloader = watchBuilds(dir);
  for (const server of servers) server.on("upgrade", reloader.upgrade);
  return {
    servers,
    close: () => {
      reloader.close();
      for (const server of servers) server.close();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run(async () => {
    const port = portFrom("JI_PORT");
    const dir = path.resolve(FRONTEND_DIR, process.env["JI_OUT_DIR"] ?? "dist");
    await serveBundles(dir, discoverBundles(path.join(FRONTEND_DIR, "src/entries")), port, process.env["LOCAL_API_URL"] || undefined);
    console.log(`Dev server: http://localhost:${port}/ (every app built in ${path.relative(process.cwd(), dir) || dir})`);
  });
}
