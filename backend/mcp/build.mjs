// Bundles the server, and the parts of frontend/src that it uses, into one file that needs no
// node_modules. With `--tests`, bundles the tests instead, and with `--smoke`, the check of a running server.
import { build } from "esbuild";
import { readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const isTests = process.argv.includes("--tests");
const isSmoke = process.argv.includes("--smoke");
const outdir = here(isTests ? "dist/tests" : isSmoke ? "dist/smoke" : "dist");
rmSync(outdir, { recursive: true, force: true });

await build({
  entryPoints: isTests ? readdirSync(here("src"), { recursive: true }).filter((file) => file.endsWith(".test.ts")).map((file) => here(`src/${file}`)) : [here(isSmoke ? "src/smoke.ts" : "src/main.ts")],
  outdir,
  entryNames: "[name]",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: "linked",
  logLevel: "warning",
  // The frontend's files need this one package, and frontend/node_modules isn't there when this deploys.
  alias: { "solid-js": here("node_modules/solid-js") },
  // What frontend/vite.config.ts writes into the site's bundles (frontend/src/lib/build-globals.d.ts).
  // Here the environment says it when the server starts.
  define: {
    __JI_TARGET__: "process.env.JI_TARGET",
    __JI_PANIC__: '"trap"',
    __JI_INJECTED_ENV__: "process.env",
  },
  // Packages in the CommonJS format look for these.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
});
