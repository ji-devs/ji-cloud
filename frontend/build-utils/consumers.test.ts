// What reads the built bundles from outside the frontend: the deploy workflow, the cache purger of the bundle bucket and
// the pages server. They are not part of this build, so nothing else notices when a bundle stops fitting them.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BUNDLE_PATTERN, discoverBundles } from "./bundles.mjs";

const repo = path.resolve(__dirname, "../..");
const read = (file: string): string => fs.readFileSync(path.join(repo, file), "utf8");
const bundles = discoverBundles(path.join(repo, "frontend/src/entries"));

const WORKFLOW = read(".github/workflows/frontend.yml");

/** The text of a job of the deploy workflow. */
function jobText(job: string): string {
  const [, text] = WORKFLOW.split(`\n  ${job}:\n`);
  expect(text, `job ${job}`).toBeDefined();
  return text?.split(/\n  [a-z-]+:\n/)[0] ?? "";
}

/** The commands of a job that `pattern` matches, one for each app and mode of its matrix. */
function commands(job: string, pattern: RegExp): string[] {
  const text = jobText(job);
  const list = (name: string): string[] => (new RegExp(`\\n        ${name}: \\[([^\\]]*)\\]`).exec(text)?.[1] ?? "").split(",").map((item) => item.trim());
  const lines = [...text.matchAll(/ run: (.*)/g)].map((match) => match[1] ?? "").filter((line) => pattern.test(line));
  return lines.flatMap((line) => list("app").flatMap((app) => list("mode").map((mode) => line.replaceAll("${{ matrix.app }}", app).replaceAll("${{ matrix.mode }}", mode))));
}

const BUCKET = "gs://${{ env.STORAGE_BUCKET }}";
const jobs = [...WORKFLOW.matchAll(/\n  ([a-z-]+):\n/g)].map((match) => match[1] ?? "").filter((job) => jobText(job).includes("gsutil "));

describe("the deploy workflow", () => {
  it("uploads from a job for the apps, one for the modules and one for the static files", () => {
    expect(jobs).toEqual(["build-app", "build-module", "copy-static"]);
  });

  it("builds and uploads every bundle that has an entry, each from the directory the build writes to the address the pages server loads", () => {
    const isModule = (bundle: string): boolean => bundle.startsWith("module/");
    const apps = bundles.filter((bundle) => !isModule(bundle));
    const modules = bundles.filter(isModule);
    expect(Math.min(apps.length, modules.length)).toBeGreaterThan(0);
    const built = (names: string[]): string[] => names.map((bundle) => `task frontend:build ENV=\${{ env.ENVIRONMENT }} APP="${bundle}"`).sort();
    expect(commands("build-app", /^task frontend:build /).sort()).toEqual(built(apps));
    expect(commands("build-module", /^task frontend:build /).sort()).toEqual(built(modules));
    // cp puts the directory js into its target, rsync makes the target equal to it.
    expect(commands("build-app", /gsutil/).sort()).toEqual(apps.map((bundle) => `gsutil -m cp -Z -r frontend/dist/${bundle}/js ${BUCKET}/${bundle}`).sort());
    expect(commands("build-module", /gsutil/).sort()).toEqual(modules.map((bundle) => `gsutil -m rsync -d -r frontend/dist/${bundle}/js ${BUCKET}/${bundle}/js`).sort());
  });

  it("uploads the static files the build writes, after it wrote them", () => {
    expect(commands("copy-static", /frontend:static|gsutil/)).toEqual(["task frontend:static", `gsutil -m rsync -d -r frontend/dist/static ${BUCKET}/static`]);
  });

  it("names only bundles the pages server can ask for", () => {
    expect(bundles.filter((bundle) => !BUNDLE_PATTERN.test(bundle))).toEqual([]);
  });
});

describe("dev apps", () => {
  it("have no Solid entry, and the build refuses one", () => {
    expect(bundles.filter((bundle) => bundle.startsWith("dev"))).toEqual([]);
    expect(BUNDLE_PATTERN.test("dev/scratch/001")).toBe(false);
    expect(BUNDLE_PATTERN.test("dev/showcase/001")).toBe(false);
  });
});

interface Purge {
  url: string;
  method: string;
}
interface Purger {
  (object: { name: string; bucket: string }): Promise<void>;
}

/** backend/fastly-purge/index.js itself, with stand-ins for the two packages it imports; nothing leaves the test. */
function purger(name: "purgeFrontendSandbox" | "purgeFrontendRelease"): { purge: Purger; purges: Purge[]; metadata: Record<string, unknown>[] } {
  const purges: Purge[] = [];
  const metadata: Record<string, unknown>[] = [];
  const fetch = (url: string, options: { method: string }) => {
    purges.push({ url, method: options.method });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: "1" }) });
  };
  class Storage {
    bucket() {
      return {
        file: () => ({
          exists: () => Promise.resolve([true]),
          setMetadata: (data: Record<string, unknown>) => Promise.resolve(void metadata.push(data)),
        }),
      };
    }
  }
  const source = read("backend/fastly-purge/index.js")
    .replace(/^import .*$/gm, "")
    .replace(/^export const /gm, "const ");
  const quiet = { log: () => undefined, warn: () => undefined, error: (error: unknown) => expect.fail(String(error)) };
  const load = new Function("fetch", "Storage", "console", `${source}\nreturn ${name};`) as (...args: unknown[]) => Purger;
  return { purge: load(fetch, Storage, quiet), purges, metadata };
}

describe("the cache purger", () => {
  it.each([
    ["purgeFrontendSandbox", "https://frontend.sandbox.jigzi.org"],
    ["purgeFrontendRelease", "https://frontend.jigzi.org"],
  ] as const)("%s drops the address a page loads the bundle from, and keeps scripts and styles out of the browser's cache", async (name, origin) => {
    const { purge, purges, metadata } = purger(name);
    const files = [...bundles.flatMap((bundle) => [`${bundle}/js/index.js`, `${bundle}/js/index-0aZ_9-bC.css`, `${bundle}/js/later-0aZ_9-bC.js`]), "static/head.css"];
    for (const file of files) await purge({ name: file, bucket: "bundles" });
    expect(purges).toEqual(files.map((file) => ({ url: `${origin}/${file}`, method: "PURGE" })));
    expect(metadata).toHaveLength(files.length);
    for (const data of metadata) expect(data).toEqual({ cacheControl: "no-cache, no-store, max-age=0, must-revalidate" });
  });
});
