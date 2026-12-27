// shared/rust/src/config.rs is authoritative for hosts: these tests read it and fail on any disagreement.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  apiUrl,
  cloudFunctionsUrl,
  envVar,
  frontendUrl,
  htmlPackagesUrl,
  isDebugLog,
  PANIC_MODE,
  legacyUrl,
  mediaUrl,
  pagesUrl,
  pagesUrlIframe,
  screenshotUrl,
  spaIframe,
  staticUrl,
  uploadsUrl,
  type RemoteTarget,
} from "./env";

const CONFIG_RS = path.resolve(__dirname, "../../../shared/rust/src/config.rs");
const TARGETS: readonly RemoteTarget[] = ["local", "sandbox", "release"];
const RUST_VARIANT: Record<string, RemoteTarget> = { Local: "local", Sandbox: "sandbox", Release: "release" };

type Arm = { literal: string } | { envKey: string; fallback: string } | { cloudSuffix: string };

/** The match arms of `fn <name>` in config.rs, by target. */
function rustArms(name: string): Map<RemoteTarget, Arm> {
  const src = fs.readFileSync(CONFIG_RS, "utf8");
  const start = src.search(new RegExp(`pub (const )?fn ${name}\\(&self\\)`));
  if (start < 0) throw new Error(`config.rs has no fn ${name}`);
  const body = src.slice(start, src.indexOf("\n    }\n", start));
  const heads = [...body.matchAll(/((?:Self::\w+\s*\|\s*)*Self::\w+)\s*=>/g)];
  const arms = new Map<RemoteTarget, Arm>();
  heads.forEach((head, i) => {
    const from = (head.index ?? 0) + head[0].length;
    const next = heads[i + 1];
    const expr = body.slice(from, next === undefined ? body.length : next.index);
    const env = expr.match(/env_var\("(\w+)"\)\s*\.unwrap_or\(format!\("([^"]*)"\)\)/);
    const cloud = expr.match(/format!\("\{\}([^"]*)",\s*self\.cloud_functions_url\(\)\)/);
    const literal = expr.match(/^\s*\{?\s*"([^"]*)"/);
    let arm: Arm;
    if (env?.[1] !== undefined && env[2] !== undefined) arm = { envKey: env[1], fallback: env[2].replace("{LOCALHOST}", "localhost") };
    else if (cloud?.[1] !== undefined) arm = { cloudSuffix: cloud[1] };
    else if (literal?.[1] !== undefined) arm = { literal: literal[1] };
    else throw new Error(`config.rs fn ${name}: arm not understood: ${expr.trim()}`);
    for (const variant of head[1]?.matchAll(/Self::(\w+)/g) ?? []) {
      const target = RUST_VARIANT[variant[1] ?? ""];
      if (target === undefined) throw new Error(`config.rs fn ${name}: unknown variant ${variant[1]}`);
      arms.set(target, arm);
    }
  });
  if (arms.size !== 3) throw new Error(`config.rs fn ${name}: found arms for ${[...arms.keys()].join(", ")}`);
  return arms;
}

const PORTED: ReadonlyArray<[string, (t: RemoteTarget, env?: Record<string, string>) => string]> = [
  ["api_url", apiUrl],
  ["uploads_url", uploadsUrl],
  ["media_url", mediaUrl],
  ["legacy_url", legacyUrl],
  ["pages_url", pagesUrl],
  ["pages_url_iframe", pagesUrlIframe],
  ["frontend_url", frontendUrl],
  ["cloud_functions_url", (t) => cloudFunctionsUrl(t)],
  ["screenshot_url", (t) => screenshotUrl(t)],
];

describe("env agrees with shared/rust/src/config.rs", () => {
  for (const [name, fn] of PORTED) {
    it(`${name} for every target, with and without the .env override`, () => {
      const arms = rustArms(name);
      for (const target of TARGETS) {
        const arm = arms.get(target);
        if (arm === undefined) throw new Error("unreachable: rustArms checks all three");
        if ("literal" in arm) expect(fn(target)).toBe(arm.literal);
        else if ("cloudSuffix" in arm) expect(fn(target)).toBe(`${cloudFunctionsUrl(target)}${arm.cloudSuffix}`);
        else {
          expect(fn(target, {})).toBe(arm.fallback);
          expect(fn(target, { [arm.envKey]: "http://override.test:1" })).toBe("http://override.test:1");
          // config.rs env_var: an empty value counts as unset.
          expect(fn(target, { [arm.envKey]: "" })).toBe(arm.fallback);
        }
      }
    });
  }
});

describe("env", () => {
  it("debug_log is on for local and sandbox, off for release (frontend/apps/crates/utils/Cargo.toml:50-52)", () => {
    expect(TARGETS.map(isDebugLog)).toEqual([true, true, false]);
  });

  it("unit tests run in overlay mode, the local target's default (vite.config.ts panicModeFor)", () => {
    expect(PANIC_MODE).toBe("overlay");
  });

  it("spaIframe appends the route path to the iframe pages URL", () => {
    expect(spaIframe("sandbox", "/module/memory/play/jig/1/2")).toBe("https://sandbox.jigzi.org/module/memory/play/jig/1/2");
  });

  it("staticUrl is under /static of the frontend's host", () => {
    expect(staticUrl("sandbox", "vmsg.wasm")).toBe("https://frontend.sandbox.jigzi.org/static/vmsg.wasm");
  });

  it("htmlPackagesUrl is the service that backend/html-packages/cdn/setup.js makes", () => {
    const services = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../backend/html-packages/cdn/services.json"), "utf8"));
    expect(htmlPackagesUrl("sandbox")).toBe(`https://${services.sandbox.name}.freetls.fastly.net`);
    expect(htmlPackagesUrl("release")).toBe("https://europe-west1-ji-cloud.cloudfunctions.net/html-package");
  });

  it("envVar treats empty as unset", () => {
    expect(envVar({ A: "" }, "A")).toBeUndefined();
    expect(envVar({ A: "x" }, "A")).toBe("x");
    expect(envVar({}, "A")).toBeUndefined();
  });
});
