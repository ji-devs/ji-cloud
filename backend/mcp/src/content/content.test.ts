// Each type: what an app writes becomes an activity that a student can play, and what it reads can be sent back.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { bodyToBodyByKind, type Body, type DragDropModuleData, type FindAnswerModuleData, type MemoryModuleData, type PosterModuleData } from "../../../../frontend/src/contract/index";
import { ACTIVITY_TYPE_NAMES, ACTIVITY_TYPES, activityTypeOf, type ActivityTypeName } from "./index";
import { breakLines, letterCount } from "./text";

const PICTURE = "Global/f2e63cf2-ee11-11eb-9b68-4bf1f063ab1c.png";
const OTHER = "User/0b0de1f0-0000-4000-8000-000000000001.png";
const PACKAGE = "0b0de1f0-0000-4000-8000-000000000002";

const realFetch = globalThis.fetch;
beforeEach(() => {
  // Every picture is a PNG of 800 x 400
  const png = Buffer.alloc(64);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(800, 16);
  png.writeUInt32BE(400, 20);
  globalThis.fetch = async () => new Response(png);
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const area = { x: 500, y: 500, width: 200, height: 100 };
const elements = [
  { text: "Noah's Ark", style: "title", x: 960, y: 200 },
  { image: PICTURE, x: 960, y: 600, width: 400 },
];
const pairs = [["dog", "כלב"], ["cat", "חתול"], ["ark", "תיבה"]];

const EXAMPLES: Readonly<Record<ActivityTypeName, object>> = {
  cover: { elements, next: "click-next" },
  poster: { elements, background: "#FDF6E3", instructions: "Look" },
  video: { url: "https://www.youtube.com/watch?v=LUQksiZ2TVw", start: 5, end: 20, whenDone: "next", elements },
  embed: { url: "https://quizlet.com/123456789", elements: [] },
  "listen-and-learn": { elements, places: [{ ...area, text: "The ark" }], hint: "highlight" },
  "answer-this": { elements, questions: [{ question: "Where is it?", correct: [area], wrong: [{ ...area, x: 1200, shape: "ellipse" }] }], attempts: null },
  "drag-and-drop": { areas: [area, { ...area, x: 1200 }], items: [{ text: "Meat", x: 500, y: 100 }, { image: PICTURE, x: 300, y: 900, width: 200, areas: [0] }, { text: "Milk", x: 900, y: 900, areas: [0, 1] }] },
  tracing: { set: "hebrew-print", characters: ["א", "ב"], attempts: 3 },
  "word-puzzle": { puzzle: "crossword", topic: "Noah", words: [["rainbow", "In the sky"], ["raven", "A black bird"], ["window", "To look out"], ["water", "Everywhere"]].map(([word, clue]) => ({ word, clue })) },
  memory: { pairs: [["dog"], ["cat"]], timeLimit: 60 },
  matching: { pairs, choices: 3 },
  flashcards: { pairs: pairs.map(([word]) => [word, { image: PICTURE }]), show: "both-cards" },
  "quiz-game": { pairs, rounds: 4 },
  "custom-activity": { customActivityId: PACKAGE, name: "Ark game", instructions: "Steer the ark" },
};

const make = (type: ActivityTypeName, content: object = EXAMPLES[type]): Promise<Body> => ACTIVITY_TYPES[type].create(content, "Jigzi");
/** The parts of an answer that tell something, and aren't sent back. */
const withoutNotes = (value: object): object => JSON.parse(JSON.stringify(value), (key: string, inner: unknown) => (/^has|HasRecording$|^questionShownInElement$|^embed$/.test(key) ? undefined : inner));
/** The saved data without its ids. */
const dataOf = <Data>(body: Body): Data => bodyToBodyByKind(body).data as Data;

for (const type of ACTIVITY_TYPE_NAMES) {
  test(`${type}: is complete, and what is read can be sent back without changing anything`, async () => {
    const body = await make(type);
    const activity = activityTypeOf(body);
    assert.equal(activity, ACTIVITY_TYPES[type]);
    assert.equal(activity.isComplete(body), true);
    const read = await activity.read(body);
    const { set, words, puzzle, language, directions, ...rest } = withoutNotes(read) as Record<string, unknown>;
    // A puzzle is made anew from its words
    const sent = type === "word-puzzle" ? rest : { ...rest, ...(set === undefined ? {} : { set }) };
    assert.ok(type !== "word-puzzle" || [words, puzzle, language, directions].every((value) => value !== undefined));
    assert.deepEqual(await activity.read(await activity.update(body, sent)), read);
  });

  test(`${type}: a field that doesn't exist is refused by name`, async () => {
    await assert.rejects(make(type, { ...EXAMPLES[type], colour: "red" }), /colour/);
  });
}

test("a change leaves what it doesn't name", async () => {
  const body = await make("poster");
  const saved = structuredClone(dataOf<PosterModuleData>(body));
  assert.ok(saved.content !== null);
  saved.content.audio = { id: PACKAGE, lib: "User" };
  saved.content.base.instructions.audio = { id: PACKAGE, lib: "User" };
  const { poster } = ACTIVITY_TYPES;

  const moved = dataOf<PosterModuleData>(await poster.update({ poster: saved }, { elements: [{ from: 1, x: 100 }] }));
  assert.equal(moved.content?.base.stickers.length, 1);
  assert.deepEqual([moved.content?.audio, moved.content?.base.instructions], [saved.content.audio, saved.content.base.instructions]);

  // A recording says what the text said
  const renamed = dataOf<PosterModuleData>(await poster.update({ poster: saved }, { instructions: "Listen" }));
  assert.deepEqual(renamed.content?.base.instructions, { text: "Listen", audio: null });
});

test("text with quotes and markup is saved as text", async () => {
  const said = 'He said "Shalom" \\ <b>';
  const body = await make("poster", { elements: [{ text: said, x: 960, y: 540 }] });
  const read = (await ACTIVITY_TYPES.poster.read(body)) as { elements: { text: string }[] };
  assert.equal(read.elements[0]?.text, said);
});

test("long text is broken into lines that fit", () => {
  assert.deepEqual(breakLines("one two three\nfour", 80, 14), ["one two", "three", "four"]);
  assert.deepEqual(breakLines("incomprehensibilities", 80, 14), ["incomprehensibilities"]);
});

test("another picture in the same place is as large as the old one", async () => {
  const { poster } = ACTIVITY_TYPES;
  const body = await poster.update(await make("poster"), { elements: [{ from: 1, image: OTHER }] });
  const read = (await poster.read(body)) as { elements: { image: string; width: number; x: number }[] };
  assert.deepEqual([read.elements[0]?.image, read.elements[0]?.width, read.elements[0]?.x], [OTHER, 400, 960]);
});

test("cards keep their recordings while they stay the same", async () => {
  const saved = dataOf<MemoryModuleData>(await make("memory"));
  const dog = saved.content?.base.pairs[0];
  assert.ok(dog !== undefined);
  dog[0].audio = { id: PACKAGE, lib: "User" };
  const now = dataOf<MemoryModuleData>(await ACTIVITY_TYPES.memory.update({ memoryGame: saved }, { pairs: [["fish"], ["dog"]] }));
  assert.deepEqual(now.content?.base.pairs.map(([first]) => first.audio), [null, dog[0].audio]);
  assert.equal(now.content?.base.mode, "Duplicate");
});

test("the sides of the cards have to fit the mode", async () => {
  await assert.rejects(make("matching", { mode: "words-images", pairs }), /picture on the second/);
  await assert.rejects(make("matching", { pairs: [["dog"], ["cat"]] }), /isn't possible here/);
});

test("what belongs in one area is spread over it, and a spot that a person chose stays", async () => {
  const saved = dataOf<DragDropModuleData>(await make("drag-and-drop"));
  const [first, second] = saved.content?.item_targets ?? [];
  assert.ok(first !== undefined && second !== undefined);
  assert.notDeepEqual(first.transform.translation, second.transform.translation);
  first.transform.translation = [0.1, 0.2, 0];
  const items = [{ from: 1, areas: [0] }, { from: 2, areas: [1] }];
  const now = dataOf<DragDropModuleData>(await ACTIVITY_TYPES["drag-and-drop"].update({ dragDrop: saved }, { items, areas: [{ from: 0 }, { from: 1 }] }));
  assert.deepEqual(now.content?.item_targets?.map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx]), [[0, 0], [1, 1]]);
  assert.deepEqual(now.content?.item_targets?.[0]?.transform.translation, [0.1, 0.2, 0]);
  await assert.rejects(make("drag-and-drop", { items: [{ text: "a", x: 1, y: 1, areas: [2] }], areas: [area] }), /area 2/);
});

test("the text that shows the questions keeps doing so, or gives way to the banner", async () => {
  const saved = dataOf<FindAnswerModuleData>(await make("answer-this"));
  assert.ok(saved.content !== null);
  saved.content.question_field = { Text: 0 };
  const change = async (list: object[]) => dataOf<FindAnswerModuleData>(await ACTIVITY_TYPES["answer-this"].update({ findAnswer: saved }, { elements: list })).content?.question_field;
  assert.deepEqual(await change([{ from: 1 }, { from: 0 }]), { Text: 1 });
  assert.deepEqual(await change([{ from: 1 }]), { Dynamic: null });
});

test("what can't work is refused with what to do instead", async () => {
  await assert.rejects(make("tracing", { set: "numbers", characters: ["א"] }), /It has: 0 1/);
  await assert.rejects(make("video", { url: "https://example.com/film" }), /YouTube or Vimeo/);
  await assert.rejects(make("embed", { url: "https://docs.google.com/document/d/abc/edit" }), /Publish to web/);
  await assert.rejects(make("word-puzzle", { puzzle: "crossword", words: ["ark", "rain", "dove", "boat"].map((word) => ({ word })) }), /needs a `clue`/);
  await assert.rejects(make("word-puzzle", { words: ["ark", "x", "dove", "boat"].map((word) => ({ word })) }), /"x": Too short/);
  await assert.rejects(make("poster", { elements: [{ image: "ark.png" }] }), /is not a picture/);
  await assert.rejects(ACTIVITY_TYPES.poster.update(await make("poster"), { elements: [{ from: 7 }] }), /`from`: 7/);
});

test("vowels don't count as letters", () => {
  const word = "תֵּבַת";
  assert.equal(letterCount(word), 3);
  assert.deepEqual(breakLines(`${word} ${word}`, 7 * 0.56 * 100 + 1, 100), [`${word} ${word}`]);
  assert.equal(breakLines(`${word} ${word}`, 6 * 0.56 * 100, 100).length, 2);
});
