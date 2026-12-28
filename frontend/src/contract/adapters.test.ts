// Replays the module body fixtures through the Body adapters, and the ModuleAssist fixtures of both
// directions through the always_show adapter.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Body, ModuleAssist } from "./generated/types";
import {
  bodyByKindToBody,
  bodyToBodyByKind,
  memoryBody,
  moduleAssistToModuleAssistUi,
  moduleAssistUiToModuleAssist,
  type BodyByKind,
  type ModuleAssistUi,
} from "./adapters";

const dir = path.resolve(__dirname, "generated/fixtures");
const read = (name: string): { value: unknown; backendReads?: unknown } => JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), "utf8"));
const KINDS = ["alef-bet-wheel", "card-quiz", "cover", "dig-site", "drag-drop", "embed", "find-answer", "flashcards", "html-package", "legacy", "matching", "memory", "poster", "resource-cover", "say-it", "shoresh-wheel", "tapping-board", "tracing", "video", "word-puzzles"];

describe("Body constructors and reader", () => {
  it("there is one body and one stored fixture per kind", () => {
    const files = fs.readdirSync(dir);
    expect(files.filter((f) => f.startsWith("body-")).sort()).toEqual(KINDS.map((k) => `body-${k}.json`));
    expect(files.filter((f) => f.startsWith("stored-")).sort()).toEqual(KINDS.map((k) => `stored-${k}.json`));
  });

  for (const kind of KINDS) {
    it(`${kind}: body and stored contents round-trip byte for byte`, () => {
      const body = read(`body-${kind}`).value as Body;
      const decoded = bodyToBodyByKind(body);
      const again = bodyByKindToBody(decoded);
      expect(JSON.stringify(again)).toBe(JSON.stringify(body));
      // The stored contents are the inner ModuleData only; wrapping them gives the body of the same kind.
      const stored = read(`stored-${kind}`).value;
      const rebuilt = bodyByKindToBody({ kind: decoded.kind, data: stored } as BodyByKind);
      expect(Object.keys(rebuilt)).toEqual(Object.keys(body));
      expect(bodyToBodyByKind(rebuilt).kind).toBe(decoded.kind);
    });
  }

  it("refuses a value with two variant keys, which the TypeScript union would accept", () => {
    const body = read("body-memory").value as Body;
    const twoTags = { ...memoryBody(bodyToBodyByKind(body).data as never), matching: {} } as Body;
    expect(() => bodyToBodyByKind(twoTags)).toThrow(/exactly one module variant/);
    expect(() => bodyToBodyByKind({} as Body)).toThrow();
  });
});

describe("ModuleAssist.always_show (UI only)", () => {
  it("reads the backend form with always_show false", () => {
    const backend = read("module-assist-backend").value as ModuleAssist;
    expect(moduleAssistToModuleAssistUi(backend)).toEqual({ ...backend, always_show: false });
  });

  it("strips always_show on write, giving what the backend reads from the old wasm client's form", () => {
    const fixture = read("module-assist-wasm-client");
    const ui = fixture.value as ModuleAssistUi;
    expect(ui.always_show).toBe(true);
    const wire = moduleAssistUiToModuleAssist(ui);
    expect(wire).toEqual(fixture.backendReads);
    expect("always_show" in wire).toBe(false);
  });
});
