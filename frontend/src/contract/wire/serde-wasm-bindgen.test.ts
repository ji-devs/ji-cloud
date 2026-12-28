// Receiver tolerance: every input given to the Rust receivers during the capture (fixtures/receivers.json) is
// accepted or rejected here exactly as there. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import { audioMixerReceivers } from "./audio-mixer.ts";
import { gifWorkerReceivers } from "./gif-worker.ts";
import { envelope, iframeReceivers, moduleToJigPlayerMessage } from "./iframe.ts";
import { parseUuid, tryDecode, type AnySchema, type SwbVersion } from "./serde-wasm-bindgen.ts";
import { readFixture, test } from "./testing.ts";
import { fromWireJson, type WireJson } from "./wire-value.ts";

type GoldenRow = { receiver: string; message: string; variant: string; accepted: boolean; error?: string };
type ProbeRow = { receiver: string; name: string; input: WireJson; accepted: boolean; decoded?: string; error?: string };
type Receivers = { goldens: GoldenRow[]; probes: ProbeRow[] };
const table = readFixture("receivers.json") as Receivers;

const receivers: Record<string, { schema: AnySchema; version: SwbVersion }> = {
  ...iframeReceivers,
  ...audioMixerReceivers,
  ...gifWorkerReceivers,
  // Not a receiver of the old build: the jig-player type through 0.3.1, captured to pin the 0.3.1 map, sequence and tuple rules.
  "jig-player@0.3.1": { schema: envelope("IframeAction", moduleToJigPlayerMessage), version: "0.3.1" },
};

const messages = new Map<string, unknown>();
for (const file of ["iframe-messages.json", "audio-mixer-messages.json", "gif-worker-messages.json"]) {
  for (const m of (readFixture(file) as { messages: { group: string; name: string; value: WireJson }[] }).messages) {
    messages.set(`${m.group}/${m.name}`, fromWireJson(m.value));
  }
}

// The transformations the capture applied to each golden before handing it to its receiver.
function walk(value: unknown, f: (v: unknown) => unknown): unknown {
  const v = f(value);
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, walk(x, f)]));
  if (Array.isArray(v)) return v.map((x) => walk(x, f));
  if (v !== null && typeof v === "object" && !(v instanceof Set)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, f)]));
  return v;
}
const mapsToObjects = (v: unknown): unknown => walk(v, (x) => (x instanceof Map ? Object.fromEntries(x) : x));
const isRecord = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x) && !(x instanceof Map) && !(x instanceof Set);
function variantInput(golden: unknown, variant: string): unknown {
  const data = isRecord(golden) ? golden["data"] : undefined;
  const single = isRecord(data) && Object.keys(data).length === 1 ? (Object.keys(data)[0] as string) : undefined;
  const inner = single !== undefined && isRecord(data) ? data[single] : undefined;
  switch (variant) {
    case "golden":
      return golden;
    case "maps-as-plain-objects":
      return mapsToObjects(golden);
    case "undefined-keys-dropped":
      return walk(golden, (x) => (isRecord(x) ? Object.fromEntries(Object.entries(x).filter(([, y]) => y !== undefined)) : x));
    case "undefined-as-null":
      return walk(golden, (x) => (x === undefined ? null : x));
    case "json-roundtrip":
      return JSON.parse(JSON.stringify(mapsToObjects(golden)));
    case "json-string":
      return JSON.stringify(mapsToObjects(golden));
    case "envelope-extra-key":
      return { ...(golden as object), extra: 1 };
    case "envelope-without-data":
      return {};
    case "data-null":
      return { data: null };
    case "data-undefined":
      return { data: undefined };
    case "unit-as-object-null":
      return { data: { [data as string]: null } };
    case "unit-as-object-undefined":
      return { data: { [data as string]: undefined } };
    case "unit-as-object-empty-array":
      return { data: { [data as string]: [] } };
    case "unit-lowercase":
      return { data: (data as string).toLowerCase() };
    case "variant-lowercase":
      return { data: { [(single as string).toLowerCase()]: inner } };
    case "variant-two-keys":
      return { data: { [single as string]: inner, Other: 1 } };
    case "variant-as-string":
      return { data: single };
    case "variant-content-extra-key":
      return { data: { [single as string]: { ...(inner as object), extra: 1 } } };
    case "tuple-extra-element":
      return { data: { [single as string]: [...(inner as unknown[]), 1] } };
    case "tuple-short":
      return { data: { [single as string]: (inner as unknown[]).slice(0, -1) } };
    case "struct-extra-key":
      return { data: { ...(data as object), extra: 1 } };
    case "unknown-variant":
      return { data: "NoSuchVariant" };
  }
  throw new Error(`unknown variant ${variant}`);
}

const verdict = (accepted: boolean): string => (accepted ? "accepted" : "rejected");

for (const row of table.goldens) {
  if (row.receiver.startsWith("module-player-raw:")) continue; // see the raw-data test below
  const receiver = receivers[row.receiver];
  test(`${row.receiver} ${verdict(row.accepted)} ${row.message} [${row.variant}]`, () => {
    assert.ok(receiver, `no receiver ${row.receiver}`);
    const golden = messages.get(row.message);
    assert.ok(golden !== undefined, `no golden ${row.message}`);
    const result = tryDecode(receiver.schema, variantInput(golden, row.variant), receiver.version);
    assert.equal(result.ok, row.accepted, result.ok ? "accepted here" : `rejected here: ${result.error}; old: ${row.error ?? "accepted"}`);
  });
}

for (const row of table.probes) {
  const receiver = receivers[row.receiver];
  test(`${row.receiver} ${verdict(row.accepted)} probe ${row.name}`, () => {
    assert.ok(receiver, `no receiver ${row.receiver}`);
    const result = tryDecode(receiver.schema, fromWireJson(row.input), receiver.version);
    assert.equal(result.ok, row.accepted, result.ok ? "accepted here" : `rejected here: ${result.error}; old: ${row.error ?? "accepted"}`);
  });
}

test("the editor-preview raw data rows are recorded for every module kind (decoding them is the module shells' job)", () => {
  const raw = table.goldens.filter((r) => r.receiver.startsWith("module-player-raw:"));
  const kinds = new Set(raw.map((r) => r.receiver));
  assert.equal(kinds.size, 15);
  // Legacy behavior: frontend/apps/crates/components/src/module/_common/play/entry/dom.rs:114 (PB-T032-001):
  // serde-wasm-bindgen 0.3.1 reads an absent key as undefined and ignores #[serde(default)], so the old receiver
  // rejects raw data whose Vec was empty and therefore skipped on write: `item_targets` of drag-drop, and
  // `question_ids` of the card modules in any JIG that is not Assess & Review (body/_groups/cards.rs:42-45).
  // Unreachable in the old UI: only non-JIG assets preview through raw data (preview.rs:202-258), and these
  // modules are JIG-only. Nothing decodes these rows yet.
  const rejected = raw.filter((r) => r.variant === "golden" && !r.accepted).map((r) => r.receiver.replace("module-player-raw:", ""));
  assert.deepStrictEqual(rejected.sort(), ["card-quiz", "drag-drop", "flashcards", "matching", "memory"]);
});

test("parseUuid takes the forms uuid 1.2 parses and returns the canonical form", () => {
  const canonical = "00000000-0000-4000-8000-0000000000d0";
  for (const form of [canonical, canonical.toUpperCase(), "000000000000400080000000000000d0", `{${canonical}}`, `urn:uuid:${canonical}`]) {
    assert.equal(parseUuid(form), canonical, form);
  }
  for (const bad of ["abc", ` ${canonical}`, `${canonical}0`, "00000000-0000-4000-8000-0000000000dg"]) assert.throws(() => parseUuid(bad), bad);
});
