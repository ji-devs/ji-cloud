// The wire-value encoding is lossless for every value postMessage carried in the old build, and matches the
// capture's encoder byte for byte. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import { readFixtureText, test } from "./testing.ts";
import { fromWireJson, toWireJson, WireValueError } from "./wire-value.ts";

test("undefined, Map, Set, bigint and the special numbers survive a round trip", () => {
  const value = { a: undefined, m: new Map<unknown, unknown>([[2, { b: [1, undefined] }]]), s: new Set(["x"]), n: 2n, f: [NaN, Infinity, -Infinity, -0, 0.5] };
  const json = toWireJson(value);
  assert.deepStrictEqual(json, {
    a: { $undefined: true },
    m: { $map: [[2, { b: [1, { $undefined: true }] }]] },
    s: { $set: ["x"] },
    n: { $bigint: "2" },
    f: [{ $number: "NaN" }, { $number: "Infinity" }, { $number: "-Infinity" }, { $number: "-0" }, 0.5],
  });
  const back = fromWireJson(json) as typeof value;
  assert.ok(Object.hasOwn(back, "a") && back.a === undefined);
  assert.ok(Object.is(back.f[3], -0));
  assert.deepStrictEqual(back, value);
});

test("values the encoding cannot carry are refused", () => {
  assert.throws(() => toWireJson({ $x: 1 }), WireValueError);
  assert.throws(() => toWireJson([1, , 3]), WireValueError);
  assert.throws(() => toWireJson(new Date(0)), WireValueError);
  assert.throws(() => toWireJson(() => 1), WireValueError);
});

test("every message golden re-encodes to its own bytes", () => {
  for (const file of ["iframe-messages.json", "audio-mixer-messages.json", "gif-worker-messages.json"]) {
    const doc = JSON.parse(readFixtureText(file)) as { messages: { value: Parameters<typeof fromWireJson>[0] }[] };
    for (const m of doc.messages) assert.equal(JSON.stringify(toWireJson(fromWireJson(m.value))), JSON.stringify(m.value));
  }
});
