// Historical module payload corpus: the new client's read and save of every module body the backend
// can serve from an old row, compared byte for byte with what the backend sent.
//
// stored/<kind>.json holds old row shapes; served.json is what the API sends for each (written and checked by
// shared/rust/tests/contract/corpus.rs, which also proves the old wasm client's read and save is a fixed
// point). Here each served body goes through the new client's path: JSON.parse (the typed client trusts
// success bodies), bodyToBodyByKind, the ModuleAssist UI adapter on every instructions/feedback, then back
// through moduleAssistUiToModuleAssist, dragDropContentToWire, bodyByKindToBody and JSON.stringify. The
// result is requests.json, which corpus.rs saves and reads through the backend again and compares with the
// served bytes, so a body read by the new client and saved unchanged is stored byte for byte like the old client's save of it.
//
// Designed differences from the old client's request bytes (each checked below or in corpus.rs):
// - D1 number spelling: serde_json writes a whole f64 as `1.0`, JSON.stringify as `1`. The backend reads both
//   as the same f64 and stores serde's spelling, so the stored row is the same (corpus.rs).
// - D2 always_show: the old wasm client wrote `always_show` on every ModuleAssist; the backend skips it
//   (shared/rust/src/domain/module/body.rs:506-508), the new client never sends it (adapters.ts).
// - D3 set order: steps_completed is a Rust HashSet, written in a random order by the old client; the new
//   client keeps the order it read. Both are compared sorted.
//
// Not catchable by shape: migration 20221201072318 turned time_limit minutes into seconds in jig_data_module
// only, so course module rows written 2022-05..2022-12 may still hold minutes in a field of the same shape.
//
// CONTRACT_CORPUS_UPDATE=1 rewrites requests.json instead of comparing.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  bodyByKindToBody,
  bodyToBodyByKind,
  dragDropContentToWire,
  moduleAssistToModuleAssistUi,
  moduleAssistUiToModuleAssist,
  type BodyByKind,
} from "../adapters";
import type { Body, ModuleAssist } from "../generated/types";

const dir = __dirname;
const readJson = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as T;

type StoredCase = { name: string; expect: "served" | "rejected"; since: string; source: string; shape: string; stored: unknown };
type StoredFile = { kind: string; cases: StoredCase[] };
type ServedEntry = { served: string } | { rejected: string };

const storedFiles: StoredFile[] = fs
  .readdirSync(path.join(dir, "stored"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => readJson<StoredFile>(path.join("stored", f)));
const served = readJson<Record<string, ServedEntry | string>>("served.json");
const servedOf = (name: string): ServedEntry => {
  const e = served[name];
  if (e === undefined || typeof e === "string") throw new Error(`served.json has no entry ${name}: rerun corpus.rs`);
  return e;
};

/** Applies `f` to every ModuleAssist of a body, keeping key order (spread replaces keys in place). */
function mapAssists(v: BodyByKind, f: (a: ModuleAssist) => ModuleAssist): BodyByKind {
  const base = <B extends { instructions: ModuleAssist; feedback: ModuleAssist }>(b: B): B => ({ ...b, instructions: f(b.instructions), feedback: f(b.feedback) });
  switch (v.kind) {
    case "Legacy":
      return v;
    case "HtmlPackage": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, instructions: f(c.instructions) } } };
    }
    case "DragDrop": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: base(c) } };
    }
    case "Memory": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Matching": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Flashcards": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "CardQuiz": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Poster": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Video": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Embed": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "TappingBoard": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Cover": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "ResourceCover": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "FindAnswer": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "Tracing": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "WordPuzzles": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "AlefBetWheel": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "ShoreshWheel": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, base: base(c.base) } } };
    }
    case "DigSite": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, instructions: f(c.instructions) } } };
    }
    case "SayIt": {
      const c = v.data.content;
      return c === null ? v : { kind: v.kind, data: { ...v.data, content: { ...c, instructions: f(c.instructions), passed: f(c.passed), not_yet: f(c.not_yet) } } };
    }
  }
}

/** The body as an editor holds it after loading a module. */
function decode(bytes: string): BodyByKind {
  return mapAssists(bodyToBodyByKind(JSON.parse(bytes) as Body), moduleAssistToModuleAssistUi);
}

/** The body as the client sends it in a module create or update request. */
function encode(v: BodyByKind): string {
  // Every ModuleAssist was made a ModuleAssistUi by decode.
  const wire = mapAssists(v, (a) => moduleAssistUiToModuleAssist(a as ModuleAssist & { always_show: boolean }));
  const out: BodyByKind = wire.kind === "DragDrop" && wire.data.content !== null ? { kind: "DragDrop", data: { ...wire.data, content: dragDropContentToWire(wire.data.content) } } : wire;
  return JSON.stringify(bodyByKindToBody(out));
}

/** JSON tokens: strings and punctuation verbatim, numbers as their spelling. */
function tokens(json: string): { t: string; num: boolean }[] {
  const out: { t: string; num: boolean }[] = [];
  const re = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\]:,]/y;
  let m: RegExpExecArray | null;
  while (re.lastIndex < json.length && (m = re.exec(json)) !== null) out.push({ t: m[0], num: /^-?\d/.test(m[0]) });
  if (re.lastIndex !== json.length) throw new Error(`not compact JSON at ${re.lastIndex}`);
  return out;
}

/** The spelling differences between two compact JSON texts; throws on any other difference. */
function numberSpellingDiffs(rust: string, ts: string): { rust: string; ts: string }[] {
  const a = tokens(rust);
  const b = tokens(ts);
  expect(b.length).toBe(a.length);
  const diffs: { rust: string; ts: string }[] = [];
  a.forEach((x, i) => {
    const y = b[i];
    if (y === undefined || x.t === y.t) return;
    if (!x.num || !y.num || Number(x.t) !== Number(y.t)) throw new Error(`token ${i}: ${x.t} became ${y.t}`);
    diffs.push({ rust: x.t, ts: y.t });
  });
  return diffs;
}

const servedCases = storedFiles.flatMap((f) => f.cases).filter((c) => c.expect === "served");
const requests: Record<string, string> = {};

describe("historical module payload corpus", () => {
  it("covers every module kind the GET path serves", () => {
    expect(storedFiles.map((f) => f.kind).sort()).toEqual(
      ["AlefBetWheel", "CardQuiz", "Cover", "DigSite", "DragDrop", "Embed", "FindAnswer", "Flashcards", "HtmlPackage", "Legacy", "Matching", "Memory", "Poster", "ResourceCover", "SayIt", "ShoreshWheel", "TappingBoard", "Tracing", "Video", "WordPuzzles"],
    );
    for (const f of storedFiles) for (const c of f.cases) expect(c.expect in servedOf(c.name), c.name).toBe(true);
  });

  for (const c of servedCases) {
    it(`${c.name}: the new client sends back what it read (${c.shape})`, () => {
      const entry = servedOf(c.name);
      if (!("served" in entry)) throw new Error("not served");
      const sent = encode(decode(entry.served));
      requests[c.name] = sent;
      // D1 is the only difference allowed: a whole f64 loses its ".0".
      for (const d of numberSpellingDiffs(entry.served, sent)) expect(d.rust).toBe(`${d.ts}.0`);
      // A decoded body carries always_show only inside the editor (D2).
      expect(sent).not.toContain("always_show");
    });
  }

  it("requests.json is what the new client sends for each served case", () => {
    const doc: Record<string, string> = {
      "//": "Generated by frontend/src/contract/corpus/corpus.test.ts from served.json (CONTRACT_CORPUS_UPDATE=1 npx vitest run src/contract/corpus). Do not edit.",
    };
    for (const c of [...servedCases].sort((x, y) => (x.name < y.name ? -1 : 1))) {
      const r = requests[c.name] ?? encode(decode((servedOf(c.name) as { served: string }).served));
      doc[c.name] = r;
    }
    const rendered = `${JSON.stringify(doc, null, 2)}\n`;
    const file = path.join(dir, "requests.json");
    if (process.env["CONTRACT_CORPUS_UPDATE"]) fs.writeFileSync(file, rendered);
    else expect(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "", "requests.json is stale: rerun with CONTRACT_CORPUS_UPDATE=1, then the corpus test of shared/rust").toBe(rendered);
  });

  it("the comparison refuses a changed value and accepts only a lost .0", () => {
    expect(numberSpellingDiffs('{"a":[1.0,2.5]}', '{"a":[1,2.5]}')).toEqual([{ rust: "1.0", ts: "1" }]);
    expect(() => numberSpellingDiffs('{"a":1.5}', '{"a":1.25}')).toThrow();
    expect(() => numberSpellingDiffs('{"a":"x"}', '{"a":"y"}')).toThrow();
  });
});
