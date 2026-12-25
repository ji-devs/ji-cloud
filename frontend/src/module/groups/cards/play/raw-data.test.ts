import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fromWireJson, type WireJson } from "../../../../contract/index";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { cardsRawDecoder, readField, readOption, readU32 } from "./raw-data";

const decode = cardsRawDecoder((settings) => ({ time_limit: readField(settings, "time_limit", readOption(readU32)) }));

/** What the old editor's preview sent for a Memory module (the golden of the wire contract). */
function golden(): { content: { base: Record<string, unknown>; player_settings: Record<string, unknown> } } {
  const { messages, goldens } = JSON.parse(readFileSync("src/contract/wire/fixtures/iframe-messages.json", "utf8")) as Record<string, { name: string; value: WireJson }[] | undefined>;
  const found = (goldens ?? messages ?? []).find(({ name }) => name === "raw-data-memory");
  if (found === undefined) throw new Error("no golden");
  return (fromWireJson(found.value) as { data: ReturnType<typeof golden> }).data;
}

const withIds = (change: (base: Record<string, unknown>) => void = () => undefined) => {
  const raw = golden();
  raw.content.base["question_ids"] = [];
  change(raw.content.base);
  return decode(raw);
};

it("refuses the message of an ordinary JIG, which has no question_ids", () => {
  expect(decode(golden()).ok).toBe(false);
});

it("reads the data with question ids into the API's form", () => {
  const result = withIds();
  if (!result.ok) throw new Error(result.error);
  expect(result.value.content?.player_settings).toEqual({ time_limit: null });
  expect(result.value.content?.base).toMatchObject({
    mode: "Duplicate",
    theme: "Chalkboard",
    instructions: { text: "Find the pairs", always_show: false },
    feedback: { text: null, audio: null },
    background: { Color: { r: 10, g: 20, b: 30, a: 255 } },
    editor_state: { step: "One", steps_completed: ["One"] },
    question_ids: [],
  });
  expect(result.value.content?.base.pairs[0]?.[0].card_content).toEqual({ Text: "shalom" });
  expect(result.value.content?.base.pairs[0]?.[1]).toMatchObject({ audio: null, card_content: { Image: { kind: "gif", lib: "Global" } } });
});

it("content may be absent; other messages are refused", () => {
  expect(decode({})).toEqual({ ok: true, value: { content: null } });
  for (const other of [undefined, null, "Play", 1, { content: 1 }, { content: { base: {} } }]) expect(decode(other).ok, JSON.stringify(other)).toBe(false);
});

it.each<[string, (base: Record<string, unknown>) => void, boolean]>([
  ["feedback left out", (base) => delete base["feedback"], false],
  ["always_show left out", (base) => (base["instructions"] = { text: "a", audio: null }), false],
  ["no background", (base) => delete base["background"], true],
  ["a unit variant as an object", (base) => (base["mode"] = { Images: null }), true],
  ["a variant without its optional content", (base) => (base["background"] = "Color"), true],
  ["an unknown mode", (base) => (base["mode"] = "duplicate"), false],
  ["a set of pairs", (base) => (base["pairs"] = new Set(base["pairs"] as unknown[])), true],
  ["one card", (base) => (base["pairs"] = [[{ audio: null, card_content: { Text: "a" } }]]), false],
  ["a colour out of range", (base) => (base["background"] = { Color: { r: 256, g: 0, b: 0, a: 0 } }), false],
  ["a malformed question id", (base) => (base["question_ids"] = ["x"]), false],
])("%s", (_name, change, accepted) => {
  expect(withIds(change).ok).toBe(accepted);
});

// All are refused for the question_ids the sender leaves out, before the settings are read, so one settings reader does
// for the four kinds.
it.each(["memory", "matching", "flashcards", "card-quiz"].flatMap((kind) => rawDataRows(kind).map((row) => [kind, row.variant, row] as const)))(
  "%s [%s] is answered as recorded",
  (_kind, _variant, { message, accepted }) => {
    expect(receives(decode, message)).toBe(accepted);
  },
);
