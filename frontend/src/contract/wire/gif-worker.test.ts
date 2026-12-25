// Two-way fixture tests of the Legacy player's GIF worker messages. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import * as typed from "./fixtures/gif-worker-messages.ts";
import { gifWorkerEvent, gifWorkerReceivers } from "./gif-worker.ts";
import { readFixture, scrambled, test } from "./testing.ts";
import { fromWireJson, toWireJson, type WireJson } from "./wire-value.ts";

type Golden = { group: string; name: string; value: WireJson };
const goldens = (readFixture("gif-worker-messages.json") as { messages: Golden[] }).messages;
const version = gifWorkerReceivers["gif-worker-main"].version;

for (const golden of goldens) {
  const mirror = (typed.gifWorker as Record<string, unknown>)[golden.name];
  test(`${golden.group}/${golden.name}: TS value -> sender bytes equal the golden`, () => {
    assert.ok(mirror !== undefined);
    assert.equal(JSON.stringify(toWireJson(gifWorkerEvent.encode(mirror as never))), JSON.stringify(golden.value));
  });
  test(`${golden.group}/${golden.name}: a scrambled value (keys reordered, extra keys, None left out) encodes to the golden`, () => {
    const input = scrambled(mirror);
    assert.notEqual(JSON.stringify(toWireJson(input)), JSON.stringify(golden.value));
    assert.equal(JSON.stringify(toWireJson(gifWorkerEvent.encode(input as never))), JSON.stringify(golden.value));
  });
  test(`${golden.group}/${golden.name}: golden -> serde-wasm-bindgen ${version} -> the TS value`, () => {
    assert.deepStrictEqual(gifWorkerEvent.decode(fromWireJson(golden.value), version), mirror);
  });
}

test("the worker's init reply decodes to the adjacently tagged Init, FrameInfo read by name", () => {
  const reply = {
    data: {
      kind: "init",
      data: [0, 120, 80, [{ x: 0, y: 0, width: 120, height: 80, has_local_palette: false, palette_offset: 13, palette_size: 256, data_offset: 800, data_length: 1200, transparent_index: null, interlaced: false, delay: 10, disposal: 2 }]],
    },
  };
  assert.deepStrictEqual(gifWorkerEvent.decode(reply, version), {
    data: {
      kind: "init",
      data: [0, 120, 80, [{ data_length: 1200, data_offset: 800, disposal: 2, has_local_palette: false, height: 80, interlaced: false, palette_offset: 13, palette_size: 256, transparent_index: undefined, width: 120, x: 0, y: 0, delay: 10 }]],
    },
  });
});
