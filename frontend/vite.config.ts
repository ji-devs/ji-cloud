// Build, test and type configuration of the Solid frontend (one project for every pages-server bundle).
//
// A production build is one Vite build per bundle, run by build-utils/build-bundles.mjs with JI_BUNDLE set to
// the bundle path (home, asset/edit, module/memory/play, ...). Each build writes:
//   {outDir}/{bundle}/js/index.js            the entry, unhashed (External contract: the pages server's
//                                            spa.html loads {frontend}/{bundle}/js/index.js, backend/pages/src/templates/spa.rs:140)
//   {outDir}/{bundle}/js/<name>-<hash>.js    lazy chunks, imported relative to the entry
//   {outDir}/{bundle}/js/<name>-<hash>.css   CSS, linked by the entry itself before it runs (see cssLinkedByEntry)
// Building bundles separately keeps every chunk of a bundle under that bundle's js/ directory: a shared chunk
// of a multi-entry build would have to live outside it.
//
// The build target (local, sandbox, release) is JI_TARGET; lib/env reads it through __JI_TARGET__. (It cannot be the Vite mode: Vite rejects the mode name "local".)
// What a plain panic does (JI_PANIC: overlay or trap) is a setting of its own that defaults from the target
// (panicModeFor), because a build for loopback origins is also made in trap mode, which is what users get. lib/env reads it through __JI_PANIC__.
import path from "node:path";
import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";
import fs from "node:fs";
import { parseEnv } from "node:util";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(frontendDir, "..");

export const TARGETS = ["local", "sandbox", "release"] as const;
export type Target = (typeof TARGETS)[number];

// The variables of the root .env that a bundle may hold, LOCAL_* only one of the local target. Empty counts as unset, as in shared/rust/src/config.rs env_var.
export const INJECTED_ENV_KEYS = [
  "LOCAL_API_URL",
  "LOCAL_UPLOADS_URL",
  "LOCAL_MEDIA_URL",
  "LOCAL_LEGACY_URL",
  "LOCAL_PAGES_URL",
  "LOCAL_PAGES_URL_IFRAME",
  "LOCAL_FRONTEND_URL",
  "LOCAL_HTML_PACKAGES_URL",
  "LOCAL_API_AUTH_OVERRIDE",
  "MIXPANEL_PROJECT_TOKEN",
] as const;

// overlay: a plain panic replaces the page with <panic-message>. trap: the page stays as it is and the panic is one
// uncaught error (lib/crash.ts plainPanic).
export const PANIC_MODES = ["overlay", "trap"] as const;
export type PanicMode = (typeof PANIC_MODES)[number];

/**
 * JI_PANIC, or the target's default when it is unset or empty. For sandbox and release trap is the only mode: a stray
 * JI_PANIC fails the build instead of putting the overlay on a live page.
 */
export function panicModeFor(target: Target, requested: string | undefined): PanicMode {
  if (requested === undefined || requested === "") return target === "local" ? "overlay" : "trap";
  const known = PANIC_MODES.find((mode) => mode === requested);
  if (known === undefined) throw new Error(`vite: JI_PANIC must be one of ${PANIC_MODES.join(", ")} (got "${requested}")`);
  if (known === "overlay" && target !== "local") throw new Error(`vite: JI_PANIC=overlay is for the local target only (target "${target}")`);
  return known;
}

function isTarget(value: string | undefined): value is Target {
  return value !== undefined && (TARGETS as readonly string[]).includes(value);
}

function injectedEnv(target: Target): Record<string, string> {
  // The process environment wins (Task loads the root .env into it), then the root .env itself: only that file, never
  // the .env.local or .env.<mode> files Vite's own loader would add.
  const file = path.join(repoRoot, ".env");
  const fromFile = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {};
  const out: Record<string, string> = {};
  for (const key of INJECTED_ENV_KEYS) {
    // The settings of somebody's own machine have no place in a bundle for the site.
    if (key.startsWith("LOCAL_") && target !== "local") continue;
    const value = process.env[key] ?? fromFile[key];
    if (value !== undefined && value !== "") out[key] = value;
  }
  return out;
}

// Links the CSS of an entry chunk from the entry itself, relative to the entry's own URL, and waits for it
// before the entry's code runs, so the first render is styled.
// CSS of lazy chunks is loaded by Vite's preload helper, also relative to the importing chunk (base "./").
function cssLinkedByEntry(): Plugin {
  return {
    name: "ji-css-linked-by-entry",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.isEntry) continue;
        const css = [...(chunk.viteMetadata?.importedCss ?? [])].map((file) => `./${path.posix.basename(file)}`);
        if (css.length === 0) continue;
        const loader =
          `await Promise.all(${JSON.stringify(css)}.map((href) => new Promise((done) => {` +
          `const link = document.createElement("link"); link.rel = "stylesheet"; ` +
          `link.href = new URL(href, import.meta.url).href; link.onload = link.onerror = () => done(undefined); ` +
          `document.head.appendChild(link); })));\n`;
        chunk.code = loader + chunk.code;
        // The loader is one line: shift the source map by one line so it still points at the sources.
        if (chunk.map) chunk.map.mappings = `;${chunk.map.mappings}`;
      }
    },
  };
}

// The developer page (task modules:dev), whose code never reaches a user.
const NOT_IN_A_BUNDLE = path.join(frontendDir, "dev") + path.sep;

// Fails a build whose bundle holds, or once held before unused code was dropped, code of that directory. A picture or
// sound taken from there by address (CSS url()) is not noticed.
function productCodeOnly(): Plugin {
  return {
    name: "ji-product-code-only",
    apply: "build",
    buildEnd(error) {
      if (error !== undefined) return;
      const found = [...this.getModuleIds()].filter((id) => path.normalize(id).startsWith(NOT_IN_A_BUNDLE));
      if (found.length > 0) this.error(`not product code, so in no bundle: ${found.map((id) => path.relative(frontendDir, id)).join(", ")}`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const isTest = mode === "test";
  const requested = process.env["JI_TARGET"];
  if (!isTest && !isTarget(requested)) {
    throw new Error(`vite: set JI_TARGET to one of ${TARGETS.join(", ")} (got "${requested ?? ""}")`);
  }
  const target: Target = isTarget(requested) ? requested : "local";
  const bundle = process.env["JI_BUNDLE"];
  const entriesDir = path.resolve(frontendDir, process.env["JI_ENTRIES_DIR"] ?? "src/entries");
  const outRoot = path.resolve(frontendDir, process.env["JI_OUT_DIR"] ?? "dist");

  return {
    root: frontendDir,
    base: "./",
    // No VITE_* variables from .env files: the bundles read build values only through `define` below.
    envDir: false,
    // Every value the bundles read at build time; tests see no developer .env.
    define: {
      __JI_TARGET__: JSON.stringify(target),
      // Unit tests run in the local target's default; a test of the other mode mocks lib/env PANIC_MODE.
      __JI_PANIC__: JSON.stringify(panicModeFor(target, isTest ? undefined : process.env["JI_PANIC"])),
      __JI_INJECTED_ENV__: JSON.stringify(isTest ? {} : injectedEnv(target)),
    },
    plugins: [solid(), productCodeOnly(), cssLinkedByEntry()],
    build: {
      target: "es2022",
      sourcemap: true,
      cssCodeSplit: true,
      modulePreload: { polyfill: false },
      emptyOutDir: true,
      ...(bundle === undefined
        ? {}
        : {
            outDir: path.join(outRoot, bundle, "js"),
            rolldownOptions: {
              input: { index: path.join(entriesDir, bundle, "index.tsx") },
              preserveEntrySignatures: false as const,
              output: {
                entryFileNames: "index.js",
                chunkFileNames: "[name]-[hash].js",
                assetFileNames: "[name]-[hash][extname]",
              },
            },
          }),
    },
    test: {
      // A suite that finds no test is a failure, not a pass.
      passWithNoTests: false,
      // Each file gets a fresh context in a worker that stays: as isolated as a process of its own, and three times faster.
      pool: "vmThreads",
      // A slow or busy computer is no failure.
      testTimeout: 20_000,
      restoreMocks: true,
      unstubGlobals: true,
      projects: [
        {
          // Components and browser services: jsdom, and Solid's client build.
          extends: true,
          test: {
            name: "dom",
            environment: "jsdom",
            // After every test, no error reached the page's crash backstop (ui/testing.ts).
            setupFiles: ["./src/ui/testing.ts"],
            include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
            exclude: ["src/contract/**"],
          },
        },
        {
          // The contract, the build scripts and the developer page: Node, so files next to a test resolve through import.meta.url.
          extends: true,
          test: {
            name: "node",
            environment: "node",
            include: ["src/contract/**/*.test.ts", "build-utils/**/*.test.ts", "dev/**/*.test.ts"],
          },
        },
      ],
    },
  };
});
