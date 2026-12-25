// Two-way fixture tests of the audio mixer messages: TS value -> sender bytes equal the golden, golden -> receiver
// -> the same TS value; every variant has a golden. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import { audioMessageFromTop, audioMessageToTop, audioMixerReceivers } from "./audio-mixer.ts";
import * as typed from "./fixtures/audio-mixer-messages.ts";
import { envelope } from "./iframe.ts";
import type { AnySchema, SwbVersion } from "./serde-wasm-bindgen.ts";
import { readFixture, scrambled, test } from "./testing.ts";
import { fromWireJson, toWireJson, type WireJson } from "./wire-value.ts";

type Golden = { group: string; name: string; variant: string; value: WireJson };
const goldens = (readFixture("audio-mixer-messages.json") as { messages: Golden[] }).messages;

const groups: Record<string, [AnySchema, SwbVersion, Record<string, unknown>]> = {
  "audio-to-top": [envelope("IframeAction", audioMessageToTop), audioMixerReceivers["mixer-top"].version, typed.audioToTop],
  "audio-from-top": [envelope("IframeAction", audioMessageFromTop), audioMixerReceivers["mixer-iframe"].version, typed.audioFromTop],
};

for (const golden of goldens) {
  const id = `${golden.group}/${golden.name}`;
  const entry = groups[golden.group];
  assert.ok(entry, `no schema for ${golden.group}`);
  const [schema, version, mirrors] = entry;
  const mirror = mirrors[golden.name];
  test(`${id}: TS value -> sender bytes equal the golden`, () => {
    assert.ok(mirror !== undefined, `no typed mirror for ${id}`);
    assert.equal(JSON.stringify(toWireJson(schema.encode(mirror as never))), JSON.stringify(golden.value));
  });
  test(`${id}: a scrambled value (keys reordered, extra keys, None left out) encodes to the golden`, () => {
    const input = scrambled(mirror);
    const encoded = JSON.stringify(toWireJson(schema.encode(input as never)));
    assert.equal(encoded, JSON.stringify(golden.value));
  });
  test(`${id}: golden -> receiver (serde-wasm-bindgen ${version}) -> the TS value`, () => {
    assert.deepStrictEqual(schema.decode(fromWireJson(golden.value), version), mirror);
  });
}

test("every variant of AudioMessageToTop and AudioMessageFromTop has a golden", () => {
  // components/src/audio/mixer/mixer.rs:374-406
  const expected: Record<string, string[]> = {
    "audio-to-top": ["Play", "InitSilently", "PauseHandleCalled", "PlayHandleCalled", "PauseAll", "PlayAll", "HandleDropped", "BroadcastContextAvailable"],
    "audio-from-top": ["DonePlaying", "ContextAvailable"],
  };
  for (const [group, variants] of Object.entries(expected)) {
    const seen = new Set(goldens.filter((g) => g.group === group).map((g) => g.variant));
    assert.deepStrictEqual([...seen].sort(), [...variants].sort(), group);
  }
});

test("a HashSet is written as an Array and read from an Array or a Set", () => {
  const value = { PauseAll: { except: ["0.25"] } } as const;
  assert.deepStrictEqual(audioMessageToTop.encode({ PauseAll: { except: ["0.25"] } }), value);
  assert.deepStrictEqual(audioMessageToTop.decode({ PauseAll: { except: new Set(["0.25"]) } }, "0.6.5"), value);
});

test("values built in code: a one-field struct drops extra keys and a HashSet drops duplicates", () => {
  const built = { PauseAll: { except: ["0.25", "0.25"], extra: 1 } };
  const golden = goldens.find((g) => g.name === "pause-all-one");
  assert.ok(golden);
  assert.equal(JSON.stringify(toWireJson(envelope("IframeAction", audioMessageToTop).encode({ data: built as never }))), JSON.stringify(golden.value));
});
