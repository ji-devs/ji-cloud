import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fromWireJson, tryDecode, type Result, type WireJson } from "../../../contract/index";
import { rawDecoder, readDesignBaseContent, readEditorState, readField, readList, readOneOf, readSticker, readString, readTrace, type Read } from "./raw-data";
import { RAW_DATA_KINDS, RAW_DATA_ROW_COUNT, rawDataRows, receives } from "./raw-data-rows/testing";

type Loose = Record<string, unknown>;

/** What the old editor's preview sent for a module (the goldens of the wire contract). */
function golden(name: string): { content: Loose } {
  const { messages } = JSON.parse(readFileSync("src/contract/wire/fixtures/iframe-messages.json", "utf8")) as { messages: { name: string; value: WireJson }[] };
  const found = messages.find((message) => message.name === name);
  if (found === undefined) throw new Error(`no golden ${name}`);
  return (fromWireJson(found.value) as { data: { content: Loose } }).data;
}

const STEPS = ["One", "Two", "Three", "Four", "Five"] as const;
const design = rawDecoder((content) => ({
  base: readField(content, "base", readDesignBaseContent),
  editor_state: readField(content, "editor_state", readEditorState(STEPS)),
}));

// The old receivers accepted these goldens (contract/wire/fixtures/receivers.json, module-player-raw:<kind>).
it.each(["poster", "video", "embed", "tapping-board", "cover", "resource-cover", "find-answer", "tracing", "word-puzzles"])("reads the design base of %s", (kind) => {
  const raw = golden(`raw-data-${kind}`);
  const result = design(raw);
  if (!result.ok) throw new Error(result.error);
  const base = raw.content["base"] as { stickers: unknown[]; theme: string };
  expect(result.value.content?.base.stickers).toHaveLength(base.stickers.length);
  // The API's form: every None is null and nothing else differs.
  const asSent = JSON.parse(JSON.stringify(base, (_key, value: unknown) => (value === undefined ? null : value))) as unknown;
  expect(result.value.content?.base).toEqual(asSent);
});

const decode = <T>(read: Read<T>, value: unknown) => rawDecoder(read)({ content: value });
const TRANSFORM = { translation: [0, 0.5, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], origin: [0, 0, 0] };
const TRACE = { transform: TRANSFORM, shape: { Rect: [0.1, 0.2] }, kind: "Regular", audio: undefined, text: undefined };

it("reads traces of every shape, and the serde aliases", () => {
  const shapes = [{ Rect: [1, 2] }, { ellipse: [1, 2] }, { Path: [[1, 2], [3, 4]] }, { PathCommands: [[{ MoveTo: [0, 0] }, true], ["ClosePath", false]] }];
  const result = decode(readList(readTrace), shapes.map((shape) => ({ ...TRACE, shape, kind: "wrong" })));
  if (!result.ok) throw new Error(result.error);
  expect(result.value.content?.map((trace) => trace.shape)).toEqual([shapes[0], { Ellipse: [1, 2] }, shapes[2], shapes[3]]);
  expect(result.value.content?.[0]).toMatchObject({ kind: "Wrong", audio: null, text: null, transform: TRANSFORM });
  expect(decode(readSticker, { text: { value: "", transform: TRANSFORM } })).toEqual({
    ok: true,
    value: { content: { Text: { value: "", transform: TRANSFORM, hover_animation: null, hidden: null } } },
  });
});

it.each<[string, unknown]>([
  ["a shape without its second number", { ...TRACE, shape: { Rect: [1] } }],
  ["an unknown kind", { ...TRACE, kind: "other" }],
  ["a kind with content", { ...TRACE, kind: { Regular: 1 } }],
  ["no transform", { ...TRACE, transform: undefined }],
  ["a text rotation", { ...TRACE, transform: { ...TRANSFORM, rotation: ["0", 0, 0, 1] } }],
])("refuses a trace with %s", (_name, trace) => {
  expect(decode(readTrace, trace).ok).toBe(false);
});

it("a list that was left out refuses the message; content may be absent", () => {
  const decoder = rawDecoder((content) => readField(content, "item_targets", readList(readOneOf(STEPS))));
  expect(decoder({ content: {} }).ok).toBe(false);
  expect(decoder({ content: { item_targets: [] } }).ok).toBe(true);
  expect(decoder({})).toEqual({ ok: true, value: { content: null } });
  expect(decoder(undefined).ok).toBe(false);
});

// The rows of the kinds that have no player here yet, read as far as the shell's readers go: the design base and the
// editor state, or the two texts of Legacy. The fields that only such a kind has are for its own decodeRaw, whose test
// takes the rows over (rawDataRows) and leaves this list.
const decodeLegacy = (value: unknown): Result<unknown, string> =>
  tryDecode({ decode: (data) => ({ game_id: readField(data, "game_id", readString), slide_id: readField(data, "slide_id", readString) }) }, value, "0.3.1");
const UNPORTED = ["tracing", "word-puzzles", "legacy"];
/** Kinds whose rows other tests assert through decodeRaw: groups/cards/play and kinds/{drag-drop,cover,poster,video,embed,resource-cover,tapping-board,find-answer}/play. */
const ELSEWHERE = ["memory", "matching", "flashcards", "card-quiz", "drag-drop", "cover", "poster", "video", "embed", "resource-cover", "tapping-board", "find-answer"];

it("every recorded row of raw data is asserted by some test", () => {
  expect([...UNPORTED, ...ELSEWHERE].sort()).toEqual([...RAW_DATA_KINDS].sort());
  expect(RAW_DATA_KINDS.flatMap((kind) => rawDataRows(kind))).toHaveLength(RAW_DATA_ROW_COUNT);
});

it.each(UNPORTED.flatMap((kind) => rawDataRows(kind).map((row) => [kind, row.variant, row] as const)))("%s [%s] is answered as recorded", (kind, _variant, { message, accepted }) => {
  expect(receives(kind === "legacy" ? decodeLegacy : design, message)).toBe(accepted);
});
