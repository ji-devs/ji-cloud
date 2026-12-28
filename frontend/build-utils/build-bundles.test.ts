// The bundle layout is an external contract of the pages server: {bundle}/js/index.js unhashed, every chunk
// and stylesheet of the bundle hashed beside it and loaded relative to the entry, /static/head.css from
// tokens.css. This builds the fixture entry under test-fixtures/ (not a product page) and checks the output.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { panicModeFor } from "../vite.config";
import { discoverBundles } from "./bundles.mjs";

const frontendDir = path.resolve(__dirname, "..");
// The script has no type declarations: this is the function the tests call.
const { moduleBundles } = (await import(path.join(frontendDir, "build-utils/build-bundles.mjs"))) as {
  moduleBundles: (bundles: string[], selection?: { kind?: string; mode?: string }) => string[];
};
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ji-bundles-"));
afterAll(() => fs.rmSync(outDir, { recursive: true, force: true }));

// Every test here runs whole builds in processes of their own, which take seconds each on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

function runBuild(args: string[], extraEnv: Record<string, string> = {}, entriesDir = "build-utils/test-fixtures/entries"): { status: number | null; out: string } {
  const r = spawnSync(process.execPath, ["build-utils/build-bundles.mjs", ...args], {
    cwd: frontendDir,
    encoding: "utf8",
    env: { ...process.env, JI_PANIC: "", ...extraEnv, JI_ENTRIES_DIR: entriesDir, JI_OUT_DIR: outDir },
  });
  return { status: r.status, out: r.stdout + r.stderr };
}

describe("build-bundles", () => {
  const result = runBuild(["--target", "local"]);
  const jsDir = path.join(outDir, "module/sample/play/js");
  const files = fs.existsSync(jsDir) ? fs.readdirSync(jsDir).sort() : [];

  it("builds the fixture bundle", () => {
    expect(result.out).toContain("built module/sample/play");
    expect(result.status).toBe(0);
  });

  it("writes the unhashed entry, hashed chunks and hashed CSS, all under {bundle}/js/", () => {
    expect(files).toContain("index.js");
    expect(files.filter((f) => /^later-[\w-]{8}\.js$/.test(f))).toHaveLength(1);
    expect(files.filter((f) => /^index-[\w-]{8}\.css$/.test(f))).toHaveLength(1);
    expect(files.filter((f) => /^later-[\w-]{8}\.css$/.test(f))).toHaveLength(1);
    const top = fs.readdirSync(outDir).sort();
    expect(top).toEqual(["module", "static"]);
  });

  it("the entry links its own CSS relative to itself before it runs, and imports chunks relatively", () => {
    const entry = fs.readFileSync(path.join(jsDir, "index.js"), "utf8");
    const css = files.find((f) => f.startsWith("index-") && f.endsWith(".css"));
    expect(entry).toContain(`await Promise.all(["./${css}"]`);
    expect(entry).toContain("new URL(href, import.meta.url)");
    expect(entry).toMatch(/import\(`\.\/later-[\w-]{8}\.js`\)/);
    expect(entry).not.toMatch(/["'`]\/[^"'`]*-[\w-]{8}\.(js|css)/);
  });

  it("emits /static/head.css unchanged from tokens.css", () => {
    const head = fs.readFileSync(path.join(outDir, "static/head.css"), "utf8");
    expect(head).toBe(fs.readFileSync(path.join(frontendDir, "src/ui/styles/tokens.css"), "utf8"));
  });

  it("emits /static/vmsg.wasm, the encoder of the vmsg package", () => {
    const wasm = fs.readFileSync(path.join(outDir, "static/vmsg.wasm"));
    expect(wasm.subarray(0, 4)).toEqual(Buffer.from("\0asm"));
    expect(wasm.equals(fs.readFileSync(path.join(frontendDir, "node_modules/vmsg/vmsg.wasm")))).toBe(true);
  });

  it("writes the files of frontend/static unchanged beside them, and deletes what is no static file any more", () => {
    const plain = path.join(frontendDir, "static");
    const names = ["favicon.ico", "icon-192x192.png", "icon-512x512.png", "icon.png", "manifest.json", "service-worker.js"];
    expect(fs.readdirSync(plain).filter((name) => !name.startsWith("."))).toEqual(names);
    for (const name of names) expect(fs.readFileSync(path.join(outDir, "static", name)).equals(fs.readFileSync(path.join(plain, name))), name).toBe(true);
    fs.writeFileSync(path.join(outDir, "static/retired.txt"), "");
    expect(runBuild(["--static-only"])).toMatchObject({ status: 0 });
    expect(fs.readdirSync(path.join(outDir, "static")).sort()).toEqual([...names, "head.css", "vmsg.wasm"].sort());
  });

  it("refuses an unknown target and an unknown bundle without building", () => {
    expect(runBuild(["--target", "production"]).status).toBe(1);
    const unknown = runBuild(["--target", "local", "--only", "module/nothing/play"]);
    expect(unknown.status).toBe(1);
    expect(unknown.out).toContain("no entry for module/nothing/play");
    // task frontend:build APP= must not build everything.
    expect(runBuild(["--target", "local", "--only", ""]).out).toContain("no entry for ");
  });
});

describe("the module bundles (task modules:build)", () => {
  const all = discoverBundles(path.join(frontendDir, "src/entries"));

  it("are the editor and the player of every kind, and no page", () => {
    const kinds = fs.readdirSync(path.join(frontendDir, "src/entries/module"));
    expect(moduleBundles(all)).toEqual(kinds.flatMap((kind) => [`module/${kind}/edit`, `module/${kind}/play`]).sort());
  });

  it("are narrowed by kind and mode, and a selection without a bundle is an error", () => {
    expect(moduleBundles(all, { kind: "memory" })).toEqual(["module/memory/edit", "module/memory/play"]);
    expect(moduleBundles(all, { kind: "memory", mode: "play" })).toEqual(["module/memory/play"]);
    expect(moduleBundles(all, { mode: "edit" })).toHaveLength(moduleBundles(all).length / 2);
    expect(() => moduleBundles(all, { kind: "memroy" })).toThrow('no module bundle for kind "memroy"');
  });

  it("build in processes of their own as they do in one", () => {
    const result = runBuild(["--target", "local", "--modules", "--kind", "sample", "--jobs", "2"]);
    expect(result.out).toContain("built module/sample/play");
    expect(result.out).toContain("build-bundles: 1 bundle(s) for local");
    expect(result.status).toBe(0);
    expect(fs.readdirSync(outDir).sort()).toEqual(["module", "static"]);
  });
});

// The developer page (task modules:dev) never reaches a user: a build that meets one of its files fails.
describe("a bundle holds product code only", () => {
  it("refuses the developer page", () => {
    const file = "dev/modules/page.ts";
    const entries = fs.mkdtempSync(path.join(os.tmpdir(), "ji-entries-"));
    fs.mkdirSync(path.join(entries, "home"));
    fs.writeFileSync(path.join(entries, "home/index.tsx"), `import ${JSON.stringify(path.join(frontendDir, file))};\n`);
    const result = runBuild(["--target", "release"], {}, entries);
    fs.rmSync(entries, { recursive: true });
    expect(result.out).toContain("not product code, so in no bundle:");
    expect(result.out).toContain(file);
    expect(result.status).toBe(1);
  });
});

// A local build shows the overlay for a plain panic, a sandbox or release build traps, and the
// harness builds the local target in both modes. The fixture calls lib/crash panic(); a trap build has no overlay writer.
describe("the panic mode of a build", () => {
  it("defaults from the target, and JI_PANIC overrides it", () => {
    expect((["local", "sandbox", "release"] as const).map((target) => panicModeFor(target, undefined))).toEqual(["overlay", "trap", "trap"]);
    expect(panicModeFor("local", "")).toBe("overlay");
    expect(panicModeFor("local", "trap")).toBe("trap");
    expect((["sandbox", "release"] as const).map((target) => panicModeFor(target, "trap"))).toEqual(["trap", "trap"]);
    for (const target of ["sandbox", "release"] as const) expect(() => panicModeFor(target, "overlay")).toThrow("JI_PANIC=overlay is for the local target only");
    expect(() => panicModeFor("local", "none")).toThrow("JI_PANIC must be one of overlay, trap");
  });

  const cases: [string, string[], Record<string, string>, "overlay" | "trap"][] = [
    ["local", ["--target", "local"], {}, "overlay"],
    ["sandbox", ["--target", "sandbox"], {}, "trap"],
    ["release", ["--target", "release"], {}, "trap"],
    ["local with --panic trap", ["--target", "local", "--panic", "trap"], {}, "trap"],
    ["local with JI_PANIC=trap", ["--target", "local"], { JI_PANIC: "trap" }, "trap"],
    ["--panic over JI_PANIC", ["--target", "local", "--panic", "overlay"], { JI_PANIC: "trap" }, "overlay"],
  ];
  it.each(cases)("%s", (_name, args, env, mode) => {
    const result = runBuild(args, env);
    expect(result.out).toContain("built module/sample/play");
    const entry = fs.readFileSync(path.join(outDir, "module/sample/play/js/index.js"), "utf8");
    expect(entry).toContain("fixture panic");
    expect(entry.includes("<panic-message></panic-message>")).toBe(mode === "overlay");
  });

  it("refuses an unknown mode", () => {
    expect(runBuild(["--target", "local", "--panic", "none"]).status).toBe(1);
    expect(runBuild(["--target", "sandbox", "--panic", "overlay"]).status).toBe(1);
    expect(runBuild(["--target", "local", "--panic"]).status).toBe(1);
    expect(runBuild(["--target", "local"], { JI_PANIC: "none" }).status).toBe(1);
  });
});
