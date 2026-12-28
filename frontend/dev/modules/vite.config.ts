// The dev server of the developer page (`task modules:dev`): the frontend's own configuration, plus the page.
//
// The production configuration (../../vite.config.ts) does not know this directory, and refuses to build a bundle that
// holds a file of it (productCodeOnly). Every host a module talks to but the media host is this server.
import { defineConfig, mergeConfig, type UserConfig } from "vite";
import base from "../../vite.config.ts";
import { LEGACY_PATH, MEDIA_PATH, UPLOADS_PATH, modulePages } from "./server.ts";

// The host of the interface's pictures and sounds (lib/env.ts mediaUrl), when the root .env names no other.
const DEFAULT_MEDIA_ORIGIN = "https://media.jigzi.org";

export default defineConfig(async (env) => {
  if (env.command !== "serve") throw new Error("the developer page is served, never built");
  const port = Number(process.env["JI_PORT"]);
  if (!Number.isInteger(port) || port <= 0) throw new Error("set JI_PORT (task modules:dev does)");
  const origin = `http://localhost:${port}`;
  const mediaOrigin = process.env["LOCAL_MEDIA_URL"] || DEFAULT_MEDIA_ORIGIN;
  const overlay = process.env["JI_MEDIA_OVERLAY"] || undefined;
  const own: UserConfig = {
    appType: "custom",
    // These replace the values of the root .env: no key, token or host of it reaches the page.
    define: {
      __JI_INJECTED_ENV__: JSON.stringify({
        LOCAL_API_URL: origin,
        LOCAL_UPLOADS_URL: `${origin}${UPLOADS_PATH}`,
        LOCAL_MEDIA_URL: overlay === undefined ? mediaOrigin : `${origin}${MEDIA_PATH}`,
        LOCAL_LEGACY_URL: `${origin}${LEGACY_PATH}`,
        LOCAL_FRONTEND_URL: origin,
        LOCAL_HTML_PACKAGES_URL: process.env["LOCAL_HTML_PACKAGES_URL"],
        LOCAL_PAGES_URL_IFRAME: origin,
      }),
    },
    plugins: [modulePages(mediaOrigin, overlay)],
    optimizeDeps: { entries: ["src/entries/module/**/index.tsx", "src/entries/asset/play/index.tsx"] },
    server: { host: "localhost", port, strictPort: true, watch: { ignored: ["**/dist/**"] } },
  };
  return mergeConfig(await (typeof base === "function" ? base(env) : base), own);
});
