import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fromWireJson, type WireJson } from "../../../../../contract/index";
import type { RawFields } from "../strategy";
import { rawDataMessage } from "./raw-data-message";

const { messages } = JSON.parse(readFileSync("src/contract/wire/fixtures/iframe-messages.json", "utf8")) as { messages: { group: string; name: string; value: WireJson }[] };
const goldens = messages.filter(({ group }) => group === "iframe-init-raw");

/** The fields of every kind that has some (shared/rust/src/domain/module/body: _groups/cards.rs:44, drag_drop.rs:125, word_puzzles.rs:180, tracing.rs:268). */
const FIELDS: RawFields = {
  leftOut: { question_ids: "empty list", item_targets: "empty list", assess_review: "none" },
  singlePrecision: ["lane_width"],
};

/** The value the API gives for the same Rust value. */
function apiForm(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value, (key, item: unknown) => (key === "always_show" ? undefined : item === undefined ? null : item)).replaceAll(',"always_show":null', "")) as unknown;
}

it("has a golden per kind", () => {
  expect(goldens.length).toBe(15);
});

it.each(goldens.map(({ name, value }) => [name, value] as const))("%s is the message the old editor sent", (_name, value) => {
  const golden = fromWireJson(value) as { data: unknown };
  const api = apiForm(golden.data);
  expect(JSON.stringify(api)).not.toContain("always_show");
  expect(rawDataMessage(api, FIELDS)).toStrictEqual(golden);
});

it("leaves empty optional fields out and writes single precision", () => {
  const content = { question_ids: [], item_targets: [], assess_review: null, pairs: [], lane_width: 160.1, word_search: null };
  expect(rawDataMessage({ content }, FIELDS)).toStrictEqual({ data: { content: { pairs: [], lane_width: Math.fround(160.1), word_search: undefined } } });
  expect(rawDataMessage({ question_ids: ["a"], assess_review: { ai_mode: null } }, FIELDS)).toStrictEqual({ data: { question_ids: ["a"], assess_review: { ai_mode: undefined } } });
  expect(rawDataMessage({ content: null })).toStrictEqual({ data: { content: undefined } });
});

it("writes the fields a kind does not name like any other", () => {
  expect(rawDataMessage({ question_ids: [], assess_review: null, lane_width: 160.1 })).toStrictEqual({ data: { question_ids: [], assess_review: undefined, lane_width: 160.1 } });
});

it("keeps an always_show that is set", () => {
  expect(rawDataMessage({ feedback: { text: "a", audio: null, always_show: true } })).toStrictEqual({ data: { feedback: { text: "a", audio: undefined, always_show: true } } });
});
