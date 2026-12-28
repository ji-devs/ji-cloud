// Each type: what an app writes becomes an activity that a student can play, and what it reads can be sent back.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { bodyToBodyByKind, type Body, type DragDropModuleData, type FindAnswerModuleData, type MemoryModuleData, type PosterModuleData, type Trace, type TracingModuleData, type VideoModuleData } from "../../../../frontend/src/contract/index";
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

  assert.equal(Reflect.get(read.elements[0] ?? {}, "hasOtherFormatting"), true);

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
