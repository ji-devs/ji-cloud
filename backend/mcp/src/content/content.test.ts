// Each type: what an app writes becomes an activity that a student can play, and what it reads can be sent back.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { bodyToBodyByKind, type Body, type DragDropModuleData, type FindAnswerModuleData, type MemoryModuleData, type PosterModuleData, type Trace, type TracingModuleData, type VideoModuleData, type WordPuzzlesModuleData } from "../../../../frontend/src/contract/index";
import { ACTIVITY_TYPE_NAMES, ACTIVITY_TYPES, activityTypeOf, type ActivityTypeName } from "./index";
import { readArea, writeArea } from "./stage";
import { breakLines, letterCount } from "./text";

const PICTURE = "Global/f2e63cf2-ee11-11eb-9b68-4bf1f063ab1c.png";
const OTHER = "User/0b0de1f0-0000-4000-8000-000000000001.png";
const PACKAGE = "0b0de1f0-0000-4000-8000-000000000002";
const RECORDING = `User/${PACKAGE}.mp3`;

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
  "alef-bet-wheel": { mode: "word-builder", letters: ["bet", "dalet", "tav-no-dagesh"], vowels: ["kamatz"], words: [{ word: "דָּג", meaning: "fish", image: PICTURE }], tries: 3, showEnglish: true },
  "shoresh-wheel": { mode: "make-the-verb", roots: ["כתב", "למד"], binyanim: ["paal"], tenses: ["past", "action-noun"], rounds: 6, tries: null },
  "custom-activity": { customActivityId: PACKAGE, name: "Ark game", instructions: "Steer the ark" },
};

const make = (type: ActivityTypeName, content: object = EXAMPLES[type]): Promise<Body> => ACTIVITY_TYPES[type].create(content, "Jigzi");
/** The saved data without its ids. */
const dataOf = <Data>(body: Body): Data => bodyToBodyByKind(body).data as Data;

for (const type of ACTIVITY_TYPE_NAMES) {
  test(`${type}: is complete, and what is read can be sent back without changing anything`, async () => {
    const body = await make(type);
    const activity = activityTypeOf(body);
    assert.equal(activity, ACTIVITY_TYPES[type]);
    assert.equal(activity.isComplete(body), true);
    const read = await activity.read(body);
    assert.ok(Object.keys(read).length > 1);
    assert.deepEqual(await activity.update(body, read), body);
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
  // Unless it is sent back beside the new text
  const kept = dataOf<PosterModuleData>(await poster.update({ poster: saved }, { instructions: "Listen!", instructionsRecording: RECORDING }));
  assert.deepEqual(kept.content?.base.instructions, { text: "Listen!", audio: { id: PACKAGE, lib: "User" } });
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

test("a text keeps the parts that a person made different", async () => {
  const saved = dataOf<PosterModuleData>(await make("poster", { elements: [{ text: "x", x: 500, y: 500 }, { image: PICTURE, x: 900, y: 500 }] }));
  const value = JSON.stringify({
    version: "0.1.0",
    content: [
      { children: [{ text: "The shofar", element: "H1" }], align: "Center" },
      { children: [{ text: "is ", element: "P1" }, { text: "blown", element: "P1", color: "#FF0000FF", font: "Some Font" }] },
    ],
  });
  const [sticker] = saved.content?.base.stickers ?? [];
  assert.ok(sticker !== undefined && "Text" in sticker);
  sticker.Text.value = value;
  const change = async (element: object) => {
    const now = dataOf<PosterModuleData>(await ACTIVITY_TYPES.poster.update({ poster: saved }, { elements: [{ from: 0, ...element }, { from: 1 }] })).content?.base.stickers[0];
    assert.ok(now !== undefined && "Text" in now);
    return now.Text.value;
  };
  const read = (await ACTIVITY_TYPES.poster.read({ poster: saved })) as { elements: object[] };
  assert.equal(await change({ x: 700 }), value);
  assert.equal(await change({ ...read.elements[0], x: 700 }), value);

  const { parts } = read.elements[0] as { parts: object[] };
  assert.deepEqual(parts, [{ text: "The shofar" }, { text: "\nis ", style: "text", align: null }, { text: "blown", style: "text", align: null, color: "#FF0000", font: "Some Font" }]);
  // The same parts with one word more: all the others look as they did
  const longer = JSON.parse(await change({ ...read.elements[0], parts: [...parts, { text: "!" }] })).content;
  assert.deepEqual(longer, [JSON.parse(value).content[0], { children: [...JSON.parse(value).content[1].children, { text: "!", element: "H1" }] }]);

  const underlined = JSON.parse(await change({ underline: true })).content;
  assert.deepEqual(underlined[1].children[1], { text: "blown", element: "P1", color: "#FF0000FF", font: "Some Font", underline: true });
  const renamed = JSON.parse(await change({ text: "A shofar\nis blown\nloudly" })).content;
  assert.deepEqual(renamed, [
    { children: [{ text: "A shofar", element: "H1" }], align: "Center" },
    JSON.parse(value).content[1],
    { children: [{ text: "loudly", element: "P1" }] },
  ]);
});

test("a kept item to drag stays one, with its recording and its area", async () => {
  const saved = dataOf<DragDropModuleData>(await make("drag-and-drop"));
  const kind = saved.content?.items[1]?.kind;
  assert.ok(kind !== undefined && kind !== "Static");
  kind.Interactive.audio = { id: PACKAGE, lib: "User" };
  const change = async (content: object) => dataOf<DragDropModuleData>(await ACTIVITY_TYPES["drag-and-drop"].update({ dragDrop: saved }, content)).content;
  const [target] = saved.content?.item_targets ?? [];
  assert.equal(target?.sticker_idx, 1);

  const moved = await change({ items: [{ from: 0 }, { from: 1, x: 300 }, { from: 2 }] });
  assert.deepEqual([moved?.items[1]?.kind, moved?.item_targets, moved?.target_areas], [kind, saved.content?.item_targets, saved.content?.target_areas]);
  // The areas change places, and so get other numbers
  const swapped = await change({ areas: [{ from: 1 }, { from: 0 }] });
  assert.deepEqual(swapped?.item_targets?.find(({ sticker_idx }) => sticker_idx === 1), { ...target, trace_idx: 1 - target.trace_idx });
  // A number that an item had before can mean another area now
  const renamed = await change({ areas: [{ from: 1 }, { from: 0 }], items: [{ from: 0 }, { from: 1, areas: [target.trace_idx] }, { from: 2 }] });
  assert.equal(renamed?.item_targets?.find(({ sticker_idx }) => sticker_idx === 1)?.trace_idx, target.trace_idx);
  // Also when the items are sent as they were read
  const { items } = (await ACTIVITY_TYPES["drag-and-drop"].read({ dragDrop: saved })) as { items: object[] };
  const targetsAfter = async (areas: object[]) => (await change({ areas, items }))?.item_targets?.map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx]).sort();
  const numbers = saved.content?.item_targets?.map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx]).sort();
  assert.deepEqual(await targetsAfter([{ from: 1 }, { from: 0 }]), numbers);
  assert.deepEqual(await targetsAfter([{ ...area, y: 700 }, { from: 1 }]), numbers);
  const fixed = await change({ items: [{ from: 0 }, { from: 1, areas: [] }, { from: 2 }] });
  assert.equal(fixed?.items[1]?.kind, "Static");
  await assert.rejects(change({ areas: [{ from: 1 - target.trace_idx }] }), /left out/);
});

test("an older Drag & Drop, which says only where its items go, keeps that", async () => {
  const saved = dataOf<DragDropModuleData>(await make("drag-and-drop"));
  assert.ok(saved.content !== null);
  const { item_targets = [] } = saved.content;
  saved.content.item_targets = [];
  const now = dataOf<DragDropModuleData>(await ACTIVITY_TYPES["drag-and-drop"].update({ dragDrop: saved }, { items: [{ from: 0, x: 700 }, { from: 1 }, { from: 2 }] }));
  // It holds one place for an item
  assert.deepEqual(now.content?.item_targets, item_targets.filter(({ trace_idx }) => trace_idx === 0));
});

test("the mode that a person chose stays while the pairs fit it", async () => {
  const change = async (from: string, to: object[]) =>
    ((await ACTIVITY_TYPES.matching.read(await ACTIVITY_TYPES.matching.update(await make("matching", { mode: from, pairs }), { pairs: to }))) as { mode: string }).mode;
  assert.equal(await change("lettering", [...pairs, ["bear", "דוב"]]), "lettering");
  assert.equal(await change("riddles", [["dog", { image: PICTURE }], ["cat", { image: PICTURE }]]), "words-images");
  const same = await make("memory");
  assert.equal(((await ACTIVITY_TYPES.memory.read(await ACTIVITY_TYPES.memory.update(same, { pairs }))) as { mode: string }).mode, "translate");
});

test("an area that a person stretched or drew is read as it looks, and keeps its outline", () => {
  const transform = { ...writeArea({ x: 500, y: 500 }, "Regular").transform, translation: [0.1, 0.1, 0] as [number, number, number], scale: [2, 1, 1] as [number, number, number] };
  const rect: Trace = { transform, shape: { Rect: [0.1, 0.2] }, kind: "Regular", audio: null, text: null };
  const { x, y, width, height } = readArea(rect, 0);
  assert.deepEqual([x, y, width, height], [288, 216, 384, 216]);
  const wider = readArea(writeArea({ width: 480 }, "Regular", rect), 0);
  assert.deepEqual([wider.x, wider.y, wider.width, wider.height], [288, 216, 480, 216]);

  const drawn: Trace = { ...rect, shape: { Path: [[0, 0], [0.1, 0], [0.1, 0.2]] } };
  const moved = writeArea({ x: 960 }, "Regular", drawn);
  assert.deepEqual([moved.shape, moved.transform.scale, readArea(moved, 0).x], [drawn.shape, [2, 1, 1], 960]);
  assert.equal(readArea(writeArea({ shape: "ellipse" }, "Regular", drawn), 0).width, 384);
});

test("a video stays in front of what was behind it", async () => {
  const saved = dataOf<VideoModuleData>(await make("video", { url: "https://www.youtube.com/watch?v=LUQksiZ2TVw", elements: [{ text: "a", x: 1, y: 1 }, { text: "b", x: 1, y: 1 }] }));
  const stickers = saved.content?.base.stickers;
  assert.ok(stickers !== undefined);
  const [embed] = stickers.splice(0, 1);
  assert.ok(embed !== undefined && "Embed" in embed);
  stickers.splice(1, 0, embed);
  const now = dataOf<VideoModuleData>(await ACTIVITY_TYPES.video.update({ video: saved }, { elements: [{ from: 0, x: 50 }, { from: 2 }, { text: "c", x: 1, y: 1 }] }));
  assert.deepEqual(now.content?.base.stickers.map((sticker) => Object.keys(sticker)[0]), ["Text", "Embed", "Text", "Text"]);
});

test("a letter that a person redrew and recorded stays, until another set is asked for", async () => {
  const { tracing } = ACTIVITY_TYPES;
  const saved = dataOf<TracingModuleData>(await make("tracing"));
  const [alef] = saved.content?.items ?? [];
  const [stroke] = alef?.strokes ?? [];
  assert.ok(saved.content !== null && alef !== undefined && stroke !== undefined);
  stroke.path = "M0 0 L1 1";
  alef.audio = { id: PACKAGE, lib: "User" };
  const change = async (content: object) => dataOf<TracingModuleData>(await tracing.update({ tracing: saved }, content)).content;
  assert.deepEqual((await change({ characters: ["ג", "א"] }))?.items[1], alef);
  const twice = (await change({ characters: ["א", "א"] }))?.items ?? [];
  assert.notEqual(twice[0]?.id, twice[1]?.id);
  assert.notDeepEqual((await change({ set: "hebrew-cursive" }))?.items[0], alef);

  // Letters of the person's own can be put in another order, and others added from a set
  saved.content.source = "Upload";
  const swapped = await change({ characters: ["ב", "א"] });
  assert.deepEqual([swapped?.source, swapped?.items[1]], ["Upload", alef]);
  await assert.rejects(change({ characters: ["א", "ג"] }), /name the `set`/);
  assert.deepEqual((await change({ set: "hebrew-print", characters: ["א", "ג"] }))?.items[0], alef);
});

test("cards stay the same card twice when the mode says so", async () => {
  const now = await ACTIVITY_TYPES.memory.update(await make("memory"), { mode: "duplicate", pairs: [["ark", "ark"], ["dog"]] });
  assert.equal(((await ACTIVITY_TYPES.memory.read(now)) as { mode: string }).mode, "duplicate");
});

test("a Drag & Drop that a person hasn't finished can be sent back", async () => {
  const saved = dataOf<DragDropModuleData>(await make("drag-and-drop"));
  assert.ok(saved.content !== null);
  Object.assign(saved.content, { items: saved.content.items.slice(0, 1), target_areas: [], item_targets: [] });
  const read = await ACTIVITY_TYPES["drag-and-drop"].read({ dragDrop: saved });
  const now = dataOf<DragDropModuleData>(await ACTIVITY_TYPES["drag-and-drop"].update({ dragDrop: saved }, { ...read, instructions: "Drag" }));
  assert.equal(now.content?.instructions.text, "Drag");
});

/** The same content, with a recording wherever an activity can have one. */
const WITH_RECORDINGS: Readonly<Partial<Record<ActivityTypeName, object>>> = {
  cover: { elements: [{ ...elements[0], recording: RECORDING }, { ...elements[1], recording: RECORDING }], recording: RECORDING },
  poster: { elements: [{ ...elements[0], recording: RECORDING }], recording: RECORDING, next: "after-recording" },
  video: { url: "https://vimeo.com/76979871", elements },
  "listen-and-learn": { places: [{ ...area, recording: RECORDING }, { ...area, text: "The ark", recording: RECORDING }] },
  "answer-this": { questions: [{ question: "Where?", recording: RECORDING, correct: [{ ...area, recording: RECORDING }], correctRecording: RECORDING, wrong: [{ ...area, x: 1200, recording: RECORDING }], wrongRecording: RECORDING }] },
  "drag-and-drop": { areas: [area], items: [{ text: "Meat", x: 500, y: 100 }, { text: "Beef", x: 300, y: 900, areas: [0], recording: RECORDING }] },
  tracing: { set: "hebrew-print", characters: [{ character: "א", recording: RECORDING }, "ב"] },
  "alef-bet-wheel": { mode: "word-builder", words: [{ word: "דָּג", recording: RECORDING }] },
  "shoresh-wheel": { roots: ["כתב"] },
  "word-puzzle": { words: ["rainbow", "raven", "window", "water"].map((word) => ({ word, recording: RECORDING, clue: `A ${word}`, clueRecording: RECORDING })), wordListShows: "sounds" },
  memory: { pairs: [[{ text: "dog", recording: RECORDING }], ["cat", { text: "cat", recording: RECORDING }]], mode: "duplicate" },
  matching: { pairs: [[{ text: "dog", recording: RECORDING }, "כלב"], ...pairs.slice(1)] },
  flashcards: { pairs: pairs.map(([word]) => [word, { image: PICTURE, recording: RECORDING }]) },
  "quiz-game": { pairs: [["dog", { text: "כלב", recording: RECORDING }], ...pairs.slice(1)] },
};
/** How often a recording is named, in what an app reads or in what is saved. */
const count = (value: unknown, name: string): number => JSON.stringify(value).split(name).length - 1;

for (const [name, given] of Object.entries(WITH_RECORDINGS)) {
  const type = name as ActivityTypeName;
  test(`${type}: recordings are saved where the app put them, stay, and can be taken away`, async () => {
    const content = { ...given, instructionsRecording: RECORDING, feedback: "Well done", feedbackRecording: RECORDING };
    const activity = ACTIVITY_TYPES[type];
    const body = await make(type, content);
    assert.equal(activity.isComplete(body), true);
    const read = await activity.read(body);
    assert.equal(count(read, RECORDING), count(content, RECORDING));
    assert.deepEqual(await activity.update(body, read), body);
    // Beside another change too, and nothing has to be fetched for one that stays
    globalThis.fetch = async () => new Response(null, { status: 404 });
    const changed = await activity.update(body, { ...read, feedback: "Bravo" });
    assert.equal(count(changed, PACKAGE), count(body, PACKAGE));
    const without = JSON.parse(JSON.stringify(read).replaceAll(`"${RECORDING}"`, "null")) as object;
    assert.equal(count(await activity.update(body, without), PACKAGE), 0);
  });
}

test("only a recording that exists is taken", async () => {
  await assert.rejects(make("poster", { recording: "https://site/a.mp3" }), /not a recording/);
  await assert.rejects(make("poster", { recording: OTHER }), /not a recording/);
  globalThis.fetch = async () => new Response(null, { status: 404 });
  await assert.rejects(make("poster", { recording: RECORDING }), /doesn't exist/);
  await assert.rejects(make("custom-activity", { ...EXAMPLES["custom-activity"], feedbackRecording: RECORDING }), /feedbackRecording/);
});

test("a recording goes with the text it reads", async () => {
  const update = async (type: ActivityTypeName, before: object, after: object) => ACTIVITY_TYPES[type].read(await ACTIVITY_TYPES[type].update(await make(type, before), after));
  const place = { ...area, text: "The ark", recording: RECORDING };
  const read = (value: object): unknown => (value as { places: { recording?: string }[] }).places[0]?.recording;
  assert.equal(read(await update("listen-and-learn", { places: [place] }, { places: [{ from: 0, text: "A dove" }] })), undefined);
  assert.equal(read(await update("listen-and-learn", { places: [place] }, { places: [{ from: 0, text: "A dove", recording: RECORDING }] })), RECORDING);
  assert.equal(read(await update("listen-and-learn", { places: [place] }, { places: [{ from: 0, x: 700 }] })), RECORDING);
  // Only one that is dragged can be heard
  await assert.rejects(make("drag-and-drop", { areas: [area], items: [{ text: "Meat", x: 1, y: 1, recording: RECORDING }, { text: "Beef", x: 1, y: 1, areas: [0] }] }), /students can drag/);
});

// ---------- links and texts and pictures that move ----------

const HERE = "0b0de1f0-0000-4000-8000-0000000000a0";
const THERE = "0b0de1f0-0000-4000-8000-0000000000a1";
const STABLE = "0b0de1f0-0000-4000-8000-0000000000b1";
const jig = { self: HERE, modules: [{ id: HERE, stableId: "0b0de1f0-0000-4000-8000-0000000000b0" }, { id: THERE, stableId: STABLE }] };

/** Changes the first element of a poster, and gives what is saved and what is read. */
async function click(before: object, after: object, around = jig) {
  const { poster } = ACTIVITY_TYPES;
  const [first, ...others] = elements;
  const body = await poster.create({ elements: [{ ...first, ...before }, ...others] }, "Jigzi", jig);
  const now = await poster.update(body, { elements: [{ from: 0, ...after }, { from: 1 }] }, around);
  const [sticker] = dataOf<PosterModuleData>(now).content?.base.stickers ?? [];
  assert.ok(sticker !== undefined && "Text" in sticker);
  const read = (await poster.read(now, around)) as { elements: Record<string, unknown>[] };
  assert.deepEqual(await poster.update(now, read, around), now);
  return { saved: sticker.Text, read: read.elements[0] ?? {} };
}

test("an element leads to another activity, and is read under the id that the app knows", async () => {
  const { saved, read } = await click({}, { link: THERE });
  assert.deepEqual([saved.link, saved.hover_animation, saved.hidden], [{ Module: STABLE }, "Grow", null]);
  assert.equal(read["link"], THERE);
  assert.equal((await click({}, { link: "finish" })).saved.link, "Finish");
  assert.equal((await click({}, { link: THERE, hover: "tilt" })).saved.hover_animation, "Tilt");
  assert.equal((await click({}, { link: THERE, hover: null })).saved.hover_animation, null);
  // Without a link, the field isn't saved at all
  assert.equal("link" in (await click({ link: THERE }, { link: null })).saved, false);
  await assert.rejects(click({}, { link: HERE }), /itself/);
  await assert.rejects(click({}, { link: PACKAGE }), /no activity/);
});

test("a link whose activity is gone says so, and stays until the app changes it", async () => {
  const { poster } = ACTIVITY_TYPES;
  const body = await poster.create({ elements: [{ ...elements[0], link: THERE }] }, "Jigzi", jig);
  const without = { self: HERE, modules: jig.modules.slice(0, 1) };
  const read = (await poster.read(body, without)) as { elements: { link: string }[] };
  assert.equal(read.elements[0]?.link, "removed activity");
  assert.deepEqual(await poster.update(body, read, without), body);
  // An API from before links doesn't tell the ids that they are saved with
  await assert.rejects(poster.create({ elements: [{ ...elements[0], link: THERE }] }, "Jigzi", { modules: [{ id: THERE }] }), /few minutes/);
});

const CLICKS = { link: THERE, hideOnClick: "exit-left", showOnClick: "enter-top" };
type Click = keyof typeof CLICKS;
const only = (name: Click): object => ({ [name]: CLICKS[name] });
const clicksIn = (read: Readonly<Record<string, unknown>>): object => Object.fromEntries(Object.keys(CLICKS).flatMap((name) => (name in read ? [[name, read[name]]] : [])));

for (const [had, gets] of [["link", "hideOnClick"], ["link", "showOnClick"], ["hideOnClick", "link"], ["hideOnClick", "showOnClick"], ["showOnClick", "link"], ["showOnClick", "hideOnClick"]] as const) {
  test(`a click does one thing: ${gets} takes the place of ${had} only when the app says so`, async () => {
    const refused = new RegExp(`\\\`from\\\`: 0 already has \\\`${had}\\\`.*send \\\`${had}\\\`: null together with \\\`${gets}\\\``);
    await assert.rejects(click(only(had), only(gets)), refused);
    // Sent back as it was read, beside the new one
    await assert.rejects(click(only(had), { ...only(had), ...only(gets) }), refused);
    const { read } = await click(only(had), { [had]: null, ...only(gets) });
    assert.deepEqual(clicksIn(read), only(gets));
    await assert.rejects(click({}, { ...only(had), ...only(gets) }), /Use two elements/);
  });
}

test("what a click does stays when something else changes, and can be changed or taken away", async () => {
  for (const name of Object.keys(CLICKS) as Click[]) {
    assert.deepEqual(clicksIn((await click(only(name), { x: 700 })).read), only(name));
    assert.deepEqual(clicksIn((await click(only(name), { ...only(name), x: 700 })).read), only(name));
    assert.deepEqual(clicksIn((await click(only(name), { [name]: null })).read), {});
  }
  assert.deepEqual((await click({ hideOnClick: "disappear" }, { hideOnClick: "exit-left" })).saved.hidden, { OnClick: "FadeInLeft" });
  assert.equal((await click({ link: THERE }, { link: "finish" })).saved.link, "Finish");
  // null for the one that it doesn't have takes nothing away
  assert.deepEqual((await click({ showOnClick: "appear" }, { hideOnClick: null })).saved.hidden, { UntilClick: "Appear" });
});

test("a click does one thing in Tracing too, which has no links", async () => {
  const { tracing } = ACTIVITY_TYPES;
  const body = await tracing.create({ ...EXAMPLES.tracing, elements: [{ ...elements[0], showOnClick: "appear" }] }, "Jigzi");
  await assert.rejects(tracing.update(body, { elements: [{ from: 0, hideOnClick: "disappear" }] }), /already has `showOnClick`/);
  const changed = await tracing.update(body, { elements: [{ from: 0, showOnClick: null, hideOnClick: "disappear" }] });
  assert.deepEqual(clicksIn(((await tracing.read(changed)) as { elements: Record<string, unknown>[] }).elements[0] ?? {}), { hideOnClick: "disappear" });
});

test("a picture in the place of a text stays where that was, and does the same, and the other way round", async () => {
  const { poster } = ACTIVITY_TYPES;
  const [text, picture] = elements;
  const body = await poster.create({ elements: [{ ...text, x: 300, y: 200, rotate: 10, link: THERE, hover: "tilt" }, { ...picture, x: 1500, y: 800, showOnClick: "appear" }] }, "Jigzi", jig);
  const read = (await poster.read(body, jig)) as { elements: Record<string, unknown>[] };
  const [first, second] = read.elements;
  const swapped = await poster.update(
    body,
    { elements: [{ from: 0, image: picture?.image, x: first?.["x"], y: first?.["y"], link: first?.["link"] }, { from: 1, text: "Tap", x: second?.["x"], y: second?.["y"], showOnClick: "appear" }] },
    jig,
  );
  const now = ((await poster.read(swapped, jig)) as typeof read).elements;
  assert.deepEqual(["x", "y", "rotate", "link", "hover", "image"].map((name) => now[0]?.[name]), [300, 200, 10, THERE, "tilt", picture?.image]);
  assert.deepEqual(["x", "y", "showOnClick", "text"].map((name) => now[1]?.[name]), [1500, 800, "appear", "Tap"]);
});

test("a page says where a link goes on, and Tracing can move what is around it", async () => {
  const { poster, tracing } = ACTIVITY_TYPES;
  const body = await poster.create({ elements: [{ ...elements[0], link: THERE }], afterLink: "carry-on" }, "Jigzi", jig);
  assert.equal(dataOf<PosterModuleData>(body).content?.play_settings.after_link, "CarryOn");
  assert.equal(((await poster.read(body, jig)) as { afterLink: string }).afterLink, "carry-on");
  const traced = await tracing.create({ ...EXAMPLES.tracing, elements: [{ ...elements[1], hover: "buzz", showOnClick: "appear", flipVertical: true }] }, "Jigzi");
  const [sticker] = dataOf<TracingModuleData>(traced).content?.base.stickers ?? [];
  assert.ok(sticker !== undefined && "Sprite" in sticker);
  assert.deepEqual([sticker.Sprite.hover_animation, sticker.Sprite.hidden, sticker.Sprite.flip_vertical], ["Buzz", { UntilClick: "Appear" }, true]);
  assert.deepEqual(await tracing.update(traced, await tracing.read(traced)), traced);
  await assert.rejects(make("tracing", { ...EXAMPLES.tracing, elements: [{ ...elements[0], link: "finish" }] }), /link/);
  await assert.rejects(make("video", { ...EXAMPLES.video, elements: [{ ...elements[0], hover: "grow" }] }), /hover/);
});

test("a text has parts that look different, a font and a box", async () => {
  const { poster } = ACTIVITY_TYPES;
  const parts = [{ text: "The " }, { text: "shofar", color: "#C0392B", bold: true }, { text: " is\nblown", italic: true }];
  const body = await poster.create({ elements: [{ parts, style: "heading", font: "rubik", boxColor: "#FFFFFF", x: 960, y: 500 }] }, "Jigzi");
  const [sticker] = dataOf<PosterModuleData>(body).content?.base.stickers ?? [];
  assert.ok(sticker !== undefined && "Text" in sticker);
  const { content, boxColor } = JSON.parse(sticker.Text.value) as { content: { children: { text: string; element: string; font: string; weight?: number }[] }[]; boxColor: string };
  assert.deepEqual(content.map(({ children }) => children.map(({ text }) => text)), [["The ", "shofar", " is"], ["blown"]]);
  assert.ok(content.flatMap(({ children }) => children).every(({ element, font }) => element === "H2" && font === '"Rubik"'));
  assert.equal(boxColor, "#FFFFFFFF");
  const read = (await poster.read(body)) as { elements: { text: string; parts: object[]; font: string; boxColor: string }[] };
  assert.deepEqual([read.elements[0]?.text, read.elements[0]?.parts, read.elements[0]?.font, read.elements[0]?.boxColor], ["The shofar is\nblown", parts, "Rubik", "#FFFFFF"]);
  const plain = (await poster.read(await poster.update(body, { elements: [{ from: 0, font: null, boxColor: null }] }))) as { elements: object[] };
  assert.deepEqual(["font", "boxColor"].map((name) => name in (plain.elements[0] ?? {})), [false, false]);
  await assert.rejects(make("poster", { elements: [{ text: "a", font: "Nothing" }] }), /no font "Nothing"/);
  await assert.rejects(make("poster", { elements: [{ text: "a", parts: [{ text: "b" }] }] }), /different things/);
});

test("the questions are shown in a text that the app names", async () => {
  const type = ACTIVITY_TYPES["answer-this"];
  const body = await make("answer-this", { ...EXAMPLES["answer-this"], questionShownInElement: 0 });
  assert.deepEqual(dataOf<FindAnswerModuleData>(body).content?.question_field, { Text: 0 });
  assert.deepEqual(await type.update(body, await type.read(body)), body);
  assert.deepEqual(dataOf<FindAnswerModuleData>(await type.update(body, { questionShownInElement: null })).content?.question_field, { Dynamic: null });
  await assert.rejects(type.update(body, { questionShownInElement: 1 }), /isn't a text/);
  await assert.rejects(type.update(body, { questionShownInElement: 5 }), /isn't a text/);
});

test("an item comes to rest where the app says, and stays there", async () => {
  const type = ACTIVITY_TYPES["drag-and-drop"];
  const items = [{ text: "Beef", x: 300, y: 900, areas: [0, 1], spots: [{ area: 1, x: 1250, y: 480 }] }];
  const body = await make("drag-and-drop", { areas: [area, { ...area, x: 1200 }], items });
  const read = async (from: Body) => ((await type.read(from)) as { items: { spots: object[] }[] }).items[0]?.spots;
  assert.deepEqual(await read(body), [{ area: 0, x: 500, y: 500 }, { area: 1, x: 1250, y: 480 }]);
  assert.deepEqual(await read(await type.update(body, { items: [{ from: 0, x: 400 }] })), await read(body));
  await assert.rejects(type.update(body, { items: [{ from: 0, areas: [0], spots: [{ area: 1, x: 1, y: 1 }] }] }), /doesn't belong there/);
});

test("a word search has the size and the settings that the app names, and is laid out again when asked", async () => {
  const type = ACTIVITY_TYPES["word-puzzle"];
  const words = ["ark", "rain", "dove", "boat"].map((word) => ({ word }));
  const body = await make("word-puzzle", { words, gridSize: 12, playWordSound: false });
  const read = (await type.read(body)) as { gridSize: number; playWordSound: boolean };
  assert.deepEqual([read.gridSize, read.playWordSound], [12, false]);
  assert.deepEqual(await type.update(body, read), body);
  const layout = (of: Body) => JSON.stringify(dataOf<WordPuzzlesModuleData>(of).content?.word_search);
  assert.equal(layout(await type.update(body, { hints: false })), layout(body));
  assert.notEqual(layout(await type.update(body, { newLayout: true })), layout(body));
  assert.equal(((await type.read(await type.update(body, { gridSize: "auto" }))) as { gridSize: string }).gridSize, "auto");
  await assert.rejects(type.update(body, { gridSize: 9 }), /gridSize/);
});

test("the wheels refuse what they can't play", async () => {
  const wheel = (content: object) => make("alef-bet-wheel", content);
  await assert.rejects(wheel({ mode: "word-builder", words: [{ word: "דג" }] }), /needs its vowels/);
  await assert.rejects(wheel({ mode: "word-builder", words: [{ word: "fish" }] }), /one Hebrew word/);
  await assert.rejects(wheel({ mode: "picture-balloons", words: [{ word: "דָּג" }] }), /needs an `image`/);
  await assert.rejects(wheel({ mode: "say-it-fast", words: [{ word: "דָּג" }] }), /has no `words`/);
  await assert.rejects(wheel({ mode: "letter-balloons", sounds: [{ letter: "bet", vowel: "kamatz" }] }), /without a `vowel`/);
  await assert.rejects(wheel({ mode: "letter-balloons", rounds: 11 }), /at most 10/);
  await assert.rejects(make("shoresh-wheel", { roots: ["אבג"] }), /roots/);
  // All of them is the same as none, as in the editor
  const saved = dataOf<{ content: { letters: string[]; tenses?: string[] } }>(await wheel({ letters: ["vet", "alef"] }));
  assert.deepEqual(saved.content.letters, ["Alef", "Vet"]);
  const all = ["past", "present", "future", "command", "infinitive", "action-noun"];
  assert.deepEqual(dataOf<{ content: { tenses: string[] } }>(await make("shoresh-wheel", { tenses: all })).content.tenses, []);
});

test("a memory game of the same card twice stays one when it's sent with both cards", async () => {
  const now = await ACTIVITY_TYPES.memory.update(await make("memory"), { pairs: [["ark", "ark"], ["dog", "dog"]] });
  assert.equal(((await ACTIVITY_TYPES.memory.read(now)) as { mode: string }).mode, "duplicate");
});
