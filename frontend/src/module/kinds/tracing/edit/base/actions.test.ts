import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { flush } from "solid-js";
import type { ItemSource } from "../../body";
import { addUploadItem, applyPending, applySource, goToPreview, moveItem, removeCurrentUploadItem, requestSource, selectGlyph, selectItem, selectTab, setCase, setItemAudio, setItemPicture, setPassingScore, setRange, setSelectionMode, updatePlaySettings } from "./actions";
import { setEditingStrokes } from "./strokes";
import { alphabet, createTestBase, glyph, item, stubApi } from "./testing";

vi.mock(import("../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));
const ENGLISH: ItemSource = { BuiltIn: { set: "English", case: "Upper" } };
const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

beforeEach(() => void stubApi(() => undefined));
afterEach(() => vi.unstubAllGlobals());

it("One replaces the item, and the same letter keeps its id, sound and strokes", () => {
  const kept = item("A", { audio: AUDIO });
  const { base, labels, last } = createTestBase({ items: [kept] });
  selectGlyph(base, "A");
  expect(base.items.get()).toEqual([kept]);
  selectGlyph(base, "B");
  expect(labels()).toEqual(["B"]);
  expect(last()?.items[0]).toMatchObject({ label: "B", audio: null, guide: null });
  expect(last()?.items[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
  selectGlyph(base, "?");
  expect(labels()).toEqual(["B"]);
});

it("a range is set by two taps, either way round, and a third tap starts again", () => {
  const { base, labels, last } = createTestBase({ selection: { Range: { from: "A", to: "A" } } });
  selectGlyph(base, "D");
  expect([labels(), last()?.selection]).toEqual([["D"], { Range: { from: "D", to: "D" } }]);
  selectGlyph(base, "B");
  expect([labels(), base.current.get(), last()?.selection]).toEqual([["B", "C", "D"], 0, { Range: { from: "D", to: "B" } }]);
  selectGlyph(base, "F");
  expect(labels()).toEqual(["F"]);
  setRange(base, { to: "H" });
  expect([labels(), last()?.selection]).toEqual([["F", "G", "H"], { Range: { from: "F", to: "H" } }]);
  // From and To end the open range: the next tap is a first one.
  selectGlyph(base, "Z");
  expect(labels()).toEqual(["Z"]);
});

it("Pick adds and takes out, and stops at 50", () => {
  const { base, labels } = createTestBase({ selection: "Pick" });
  for (const label of ["C", "A", "B"]) selectGlyph(base, label);
  expect([labels(), base.current.get()]).toEqual([["C", "A", "B"], 2]);
  selectGlyph(base, "A");
  expect([labels(), base.current.get()]).toEqual([["C", "B"], 1]);
  const full = createTestBase({ selection: "Pick", items: Array.from({ length: 50 }, (_, i) => item(`x${i}`)) });
  selectGlyph(full.base, "A");
  expect(full.labels()).toHaveLength(50);
  expect(full.saves).toEqual([]);
});

it("One and A range ask before they keep only the current item, and Pick keeps all", () => {
  const items = ["A", "B", "C"].map((label) => item(label));
  const one = createTestBase({ selection: "Pick", items });
  selectItem(one.base, 1);
  setSelectionMode(one.base, "pick");
  expect(one.labels()).toEqual(["A", "B", "C"]);
  setSelectionMode(one.base, "range");
  expect([one.labels(), one.base.selection.get(), one.base.pending.get()]).toEqual([["A", "B", "C"], "Pick", { mode: "range", itemCount: 2 }]);
  applyPending(one.base, { mode: "range", itemCount: 2 });
  expect([one.labels(), one.last()?.selection]).toEqual([["B"], { Range: { from: "B", to: "B" } }]);
  setSelectionMode(one.base, "one");
  expect([one.labels(), one.last()?.selection, one.base.pending.get()]).toEqual([["B"], "One", null]);
  const none = createTestBase();
  setSelectionMode(none.base, "range");
  expect([none.labels(), none.last()?.selection]).toEqual([["A"], { Range: { from: "A", to: "A" } }]);
});

it("a chip moves to another place and becomes the current one", () => {
  const { base, labels } = createTestBase({ items: ["A", "B", "C"].map((label) => item(label)) });
  moveItem(base, 0, 2);
  expect([labels(), base.current.get()]).toEqual([["B", "C", "A"], 2]);
  moveItem(base, 0, 3);
  expect(labels()).toEqual(["B", "C", "A"]);
});

it("asks before a new source replaces items, and not without items", () => {
  const { base, labels, last } = createTestBase({ items: [item("A"), item("B")] });
  requestSource(base, ENGLISH);
  expect(base.pending.get()).toBeNull();
  selectTab(base, "numbers");
  expect(base.pending.get()).toEqual({ source: { BuiltIn: { set: "Numbers", case: "Upper" } }, itemCount: 2 });
  expect([base.tab.get(), labels()]).toEqual(["letters", ["A", "B"]]);
  applySource(base, { BuiltIn: { set: "Numbers", case: "Upper" } });
  expect([base.pending.get(), base.tab.get(), labels(), last()?.selection]).toEqual([null, "numbers", [], "One"]);
  selectTab(base, "upload");
  expect([base.pending.get(), base.tab.get(), last()?.source]).toEqual([null, "upload", "Upload"]);
  selectTab(base, "letters");
  setCase(base, "Lower");
  expect(last()?.source).toEqual({ BuiltIn: { set: "English", case: "Lower" } });
});

it("a shared alphabet offers the letters of the case that have strokes", () => {
  const { base, labels } = createTestBase({ source: { SharedAlphabet: { id: "a", case: "Lower" } }, selection: { Range: { from: "", to: "" } } });
  const outline = { Outline: "M1 1 L2 2" };
  base.alphabet.set(alphabet([glyph("Б", { case: "Upper" }), glyph("б", { case: "Lower", guide: outline }), glyph("в", { case: "Lower", strokes: [] }), glyph("ь")], { has_case: true }));
  selectGlyph(base, "в");
  selectGlyph(base, "Б");
  expect(labels()).toEqual([]);
  selectGlyph(base, "б");
  selectGlyph(base, "ь");
  expect(labels()).toEqual(["б", "ь"]);
  expect(base.items.get()[0]?.guide).toEqual(outline);
});

it("adds shapes with a picture and a name by their number, and takes the current one out", () => {
  const { base, labels, last } = createTestBase({ source: "Upload" });
  const image = { id: AUDIO.id, lib: "User", kind: "png" } as const;
  setItemPicture(base, image);
  expect(last()?.items).toMatchObject([{ label: "Shape 1", strokes: [], lane_width: 160, guide: { Image: image } }]);
  addUploadItem(base);
  addUploadItem(base);
  expect([labels(), base.current.get(), last()?.selection]).toEqual([["Shape 1", "Shape 2", "Shape 3"], 2, "Pick"]);
  selectItem(base, 0);
  removeCurrentUploadItem(base);
  addUploadItem(base);
  expect(labels()).toEqual(["Shape 2", "Shape 3", "Shape 4"]);
});

it("saves the sound of the current item, and each setting", () => {
  const { base, last, saves } = createTestBase({ items: [item("A"), item("B")] });
  selectItem(base, 1);
  setItemAudio(base, AUDIO);
  expect(last()?.items.map(({ audio }) => audio)).toEqual([null, AUDIO]);
  const before = saves.length;
  setPassingScore(base, 40, false);
  expect([base.playSettings.get().passing_score, saves.length - before]).toEqual([40, 0]);
  setPassingScore(base, 83, true);
  expect(last()?.play_settings.passing_score).toBe(85);
  updatePlaySettings(base, { attempts: { Limited: 3 } });
  expect(last()?.play_settings).toMatchObject({ passing_score: 85, attempts: { Limited: 3 } });
  expect(saves.length - before).toBe(2);
  // A saved score that is not a multiple of 5 stays when another setting changes.
  const odd = createTestBase();
  updatePlaySettings(odd.base, { passing_score: 72 });
  updatePlaySettings(odd.base, { strictness: "Strict" });
  expect(odd.last()?.play_settings.passing_score).toBe(72);
});

it("Continue waits on the Content step for complete items, and Try it yourself opens the last step", () => {
  const { base, step, last } = createTestBase({ items: [] });
  step.set("Two");
  flush();
  expect(base.canContinueNext()).toBe(false);
  selectGlyph(base, "A");
  flush();
  expect(base.canContinueNext()).toBe(true);
  base.items.set([item("A", { strokes: [] })]);
  flush();
  expect(base.canContinueNext()).toBe(false);
  goToPreview(base);
  flush();
  expect([step.get(), base.canContinueNext(), base.continueNext()]).toEqual(["Four", true, false]);
  expect([last()?.editor_state, [...base.stepsCompleted.get()]]).toEqual([{ step: "Four", steps_completed: ["Three"] }, ["Three"]]);
});

it("the same letter gets its strokes again after they were cleared, and keeps its sound", () => {
  const { base } = createTestBase({ items: [item("A", { strokes: [], audio: AUDIO })] });
  selectGlyph(base, "A");
  expect(base.items.get()[0]).toMatchObject({ id: "id-A", audio: AUDIO });
  expect(base.items.get()[0]?.strokes).toHaveLength(3);
});

it("undo goes on with the item that was open, and not back to before the first content", () => {
  const { base, history, reopen } = createTestBase({ selection: "Pick", items: ["A", "B", "C"].map((label) => item(label)) });
  selectItem(base, 2);
  setEditingStrokes(base, true);
  setItemAudio(base, AUDIO);
  history.undo();
  const again = reopen();
  expect([again.current.get(), again.editingStrokes.get(), again.items.get()[2]?.audio]).toEqual([2, true, null]);
  expect(createTestBase(null).history.undoable()).toBe(false);
});
