// What the author does to the items: tabs, sources, the grid, One / A range / Pick, shapes, sounds and pictures.
//
// Owns: entry/module/tracing/edit/src/base/actions.rs, without init_from_raw (../state.ts).
// Consumers: strokes.ts, alphabets.ts, main, overlay, sidebar. Cases: actions.test.ts.
import type { Audio, BuiltInSet, Guide, Image, LetterCase, Selection, Stroke } from "../../../../../contract/index";
import { MAX_ITEMS } from "../../../../../lib/module-body/tracing";
import { isGlyphReady } from "../../../../../lib/tracing-alphabet";
import type { ItemSource, TraceItem, TracingPlaySettings } from "../../body";
import { glyphSetForSource, glyphStrokes, isRtl } from "../../../../systems/tracing/glyphs";
import { DEFAULT_LANE_WIDTH, hasCase } from "../../common/items";
import { newItem } from "../../../../systems/tracing/trace-item";
import { STR_SHAPE } from "../strings";
import { loadAlphabet } from "./alphabets";
import { modifyContent, tabForSource, type Base, type ContentTab } from "./state";
import { refreshBoard } from "./strokes";

export type SelectionMode = "one" | "range" | "pick";

/** A letter, number or shape that the source offers. */
export interface SourceGlyph {
  readonly label: string;
  readonly strokes: Stroke[];
  readonly laneWidth: number;
  readonly guide: Guide | null;
  /** It has strokes; a letter of a shared alphabet can still be without. */
  readonly ready: boolean;
}

/** Saves the content, as a step of the history. */
export function save(base: Base): void {
  modifyContent(base.history, (content) => {
    content.source = base.source.get();
    content.selection = base.selection.get();
    content.items = [...base.items.get()];
    content.play_settings = base.playSettings.get();
  });
  refreshBoard(base);
}

/** What the source offers, in its order. */
export function sourceGlyphs(base: Base): SourceGlyph[] {
  const source = base.source.get();
  if (source === "Upload") return [];
  if ("BuiltIn" in source) {
    return glyphSetForSource(source.BuiltIn.set, source.BuiltIn.case).glyphs.map((glyph) => ({
      label: glyph.label,
      strokes: glyphStrokes(glyph),
      laneWidth: glyph.lane_width,
      guide: null,
      ready: true,
    }));
  }
  const alphabet = base.alphabet.get();
  if (alphabet === null) return [];
  return alphabet.glyphs
    .filter((glyph) => !alphabet.has_case || glyph.case === source.SharedAlphabet.case || glyph.case === null)
    .map((glyph) => ({ label: glyph.label, strokes: glyph.strokes, laneWidth: glyph.lane_width, guide: glyph.guide, ready: isGlyphReady(glyph) }));
}

export function isSourceRtl(base: Base): boolean {
  const source = base.source.get();
  if (source === "Upload") return false;
  if ("SharedAlphabet" in source) return base.alphabet.get()?.direction === "rtl";
  return isRtl(glyphSetForSource(source.BuiltIn.set, source.BuiltIn.case));
}

export function sourceHasCase(base: Base): boolean {
  const source = base.source.get();
  if (source === "Upload") return false;
  return "BuiltIn" in source ? hasCase(source.BuiltIn.set) : (base.alphabet.get()?.has_case ?? false);
}

/** The item of that label with its id, sound and edits, or a new one. */
function itemFor(base: Base, { label, strokes, laneWidth, guide }: SourceGlyph): TraceItem {
  const existing = base.items.get().find((item) => item.label === label);
  return existing ?? { ...newItem(crypto.randomUUID(), label, strokes, laneWidth), guide };
}

const lastIndex = (items: readonly TraceItem[]): number => Math.max(items.length - 1, 0);

/** Legacy behavior: edit/src/base/actions.rs:171-178 (PB-Q-tracing-30): the stroke tool keeps its mode and its selected stroke. */
function setItems(base: Base, items: readonly TraceItem[], current: number): void {
  base.items.set(items);
  base.current.set(Math.min(current, lastIndex(items)));
  base.editingStrokes.setNeq(false);
  save(base);
}

/** The ready ones from `from` to `to`, either way round. */
function rangeItems(base: Base, from: string, to: string): TraceItem[] {
  const glyphs = sourceGlyphs(base);
  const [a, b] = [glyphs.findIndex(({ label }) => label === from), glyphs.findIndex(({ label }) => label === to)];
  if (a === -1 || b === -1) return [];
  return glyphs
    .slice(Math.min(a, b), Math.max(a, b) + 1)
    .filter(({ ready }) => ready)
    .slice(0, MAX_ITEMS)
    .map((glyph) => itemFor(base, glyph));
}

/** A tap on the grid. */
export function selectGlyph(base: Base, label: string): void {
  const glyph = sourceGlyphs(base).find((offered) => offered.label === label && offered.ready);
  if (glyph === undefined) return;
  const selection = base.selection.get();
  if (selection === "One") {
    setItems(base, [itemFor(base, glyph)], 0);
  } else if (selection === "Pick") {
    pickGlyph(base, glyph);
  } else if (base.rangeAnchor === null) {
    base.rangeAnchor = label;
    base.selection.set({ Range: { from: label, to: label } });
    setItems(base, [itemFor(base, glyph)], 0);
  } else {
    base.rangeAnchor = null;
    const { from } = selection.Range;
    const items = rangeItems(base, from, label);
    base.selection.set({ Range: { from, to: label } });
    setItems(base, items, Math.max(items.findIndex((item) => item.label === label), 0));
  }
}

/** Adds the glyph, or takes it out. */
function pickGlyph(base: Base, glyph: SourceGlyph): void {
  const items = base.items.get();
  const index = items.findIndex((item) => item.label === glyph.label);
  if (index !== -1) setItems(base, items.toSpliced(index, 1), base.current.get());
  else if (items.length < MAX_ITEMS) setItems(base, [...items, itemFor(base, glyph)], items.length);
}

/**
 * Legacy behavior: edit/src/base/actions.rs:260-286 (PB-Q-tracing-08, PB-Q-tracing-09): One and A range drop the other items
 * without a question, and a range without a current item is stored as "" to "".
 */
export function setSelectionMode(base: Base, mode: SelectionMode): void {
  const current = currentItem(base);
  base.rangeAnchor = null;
  if (mode === "pick") {
    base.selection.set("Pick");
    save(base);
    return;
  }
  const label = current?.label ?? "";
  base.selection.set(mode === "one" ? "One" : { Range: { from: label, to: label } });
  if (mode === "range") setItems(base, rangeItems(base, label, label), 0);
  else setItems(base, current === undefined ? [] : [current], 0);
}

export function rangeOf(selection: Selection): { readonly from: string; readonly to: string } | undefined {
  return typeof selection === "object" ? selection.Range : undefined;
}

export function setRange(base: Base, change: { readonly from?: string; readonly to?: string }): void {
  const range = rangeOf(base.selection.get());
  if (range === undefined) return;
  const { from, to } = { ...range, ...change };
  base.rangeAnchor = null;
  const items = rangeItems(base, from, to);
  base.selection.set({ Range: { from, to } });
  setItems(base, items, 0);
}

export function selectItem(base: Base, index: number): void {
  if (index >= base.items.get().length) return;
  base.current.set(index);
  base.strokeTool.selected.set(null);
  refreshBoard(base);
}

/** `list` with the element at `from` moved to `to`, or undefined when there is no such place. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] | undefined {
  if (from >= list.length || to >= list.length) return undefined;
  return list.toSpliced(from, 1).toSpliced(to, 0, ...list.slice(from, from + 1));
}

export function moveItem(base: Base, from: number, to: number): void {
  const items = moved(base.items.get(), from, to);
  if (items !== undefined) setItems(base, items, to);
}

const TAB_SETS: Readonly<Record<Exclude<ContentTab, "upload">, BuiltInSet>> = { letters: "English", numbers: "Numbers", shapes: "Shapes" };

export function selectTab(base: Base, tab: ContentTab): void {
  if (base.tab.get() === tab) return;
  if (tabForSource(base.source.get()) === tab) base.tab.set(tab);
  else requestSource(base, tab === "upload" ? "Upload" : { BuiltIn: { set: TAB_SETS[tab], case: "Upper" } });
}

function isSameSource(a: ItemSource, b: ItemSource): boolean {
  if (a === "Upload" || b === "Upload") return a === b;
  if ("BuiltIn" in a) return "BuiltIn" in b && a.BuiltIn.set === b.BuiltIn.set && a.BuiltIn.case === b.BuiltIn.case;
  return "SharedAlphabet" in b && a.SharedAlphabet.id === b.SharedAlphabet.id && a.SharedAlphabet.case === b.SharedAlphabet.case;
}

/** Changes the source, after a question when there are items. */
export function requestSource(base: Base, source: ItemSource): void {
  if (isSameSource(source, base.source.get())) return;
  const itemCount = base.items.get().length;
  if (itemCount > 0) base.pending.set({ source, itemCount });
  else applySource(base, source);
}

export function applySource(base: Base, source: ItemSource): void {
  base.pending.set(null);
  base.rangeAnchor = null;
  base.tab.set(tabForSource(source));
  let load: (() => Promise<void>) | undefined;
  if (typeof source === "object" && "SharedAlphabet" in source && base.alphabet.get()?.id !== source.SharedAlphabet.id) {
    const { id } = source.SharedAlphabet;
    base.alphabet.set(null);
    load = () => loadAlphabet(base, id);
  }
  base.source.set(source);
  base.selection.set("One");
  setItems(base, [], 0);
  void load?.();
}

export function setCase(base: Base, letterCase: LetterCase): void {
  requestSource(base, withCase(base.source.get(), letterCase));
}

function withCase(source: ItemSource, letterCase: LetterCase): ItemSource {
  if (source === "Upload") return source;
  if ("BuiltIn" in source) return { BuiltIn: { ...source.BuiltIn, case: letterCase } };
  return { SharedAlphabet: { ...source.SharedAlphabet, case: letterCase } };
}

export function caseOf(source: ItemSource): LetterCase {
  if (source === "Upload") return "Upper";
  return "BuiltIn" in source ? source.BuiltIn.case : source.SharedAlphabet.case;
}

export function currentItem(base: Base): TraceItem | undefined {
  return base.items.get()[base.current.get()];
}

function updateCurrentItem(base: Base, change: Partial<TraceItem>): void {
  const [items, index] = [base.items.get(), base.current.get()];
  const item = items[index];
  if (item === undefined) return;
  base.items.set(items.with(index, { ...item, ...change }));
  save(base);
}

export function setItemAudio(base: Base, audio: Audio | null): void {
  updateCurrentItem(base, { audio });
}

export function setItemPicture(base: Base, image: Image): void {
  if (base.items.get().length === 0) addUploadItem(base);
  updateCurrentItem(base, { guide: { Image: image } });
}

/** Legacy behavior: edit/src/base/actions.rs:391-407 (PB-Q-tracing-03): after one was removed, two shapes can have the same name. */
export function addUploadItem(base: Base): void {
  const items = base.items.get();
  if (items.length >= MAX_ITEMS) return;
  base.selection.set("Pick");
  setItems(base, [...items, newItem(crypto.randomUUID(), `${STR_SHAPE} ${items.length + 1}`, [], DEFAULT_LANE_WIDTH)], items.length);
}

export function removeCurrentUploadItem(base: Base): void {
  const [items, index] = [base.items.get(), base.current.get()];
  if (index < items.length) setItems(base, items.toSpliced(index, 1), index);
}

/** Legacy behavior: edit/src/base/sidebar/settings.rs:112-128 (PB-Q-tracing-12): each step of a slider is a step of the history. */
export function updatePlaySettings(base: Base, change: Partial<TracingPlaySettings>): void {
  base.playSettings.set({ ...base.playSettings.get(), ...change });
  save(base);
}

/** In steps of 5, 0 to 100. */
export function setPassingScore(base: Base, score: number): void {
  updatePlaySettings(base, { passing_score: Math.min(Math.max(Math.round(score / 5) * 5, 0), 100) });
}

/** "Try it yourself". Legacy behavior: edit/src/base/actions.rs:419-422 (PB-Q-tracing-11): the step is set without a step change. */
export function goToPreview(base: Base): void {
  base.step.set("Four");
}
