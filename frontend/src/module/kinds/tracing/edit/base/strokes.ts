// The stroke tool: draws, edits, orders and deletes the strokes of the current item, or of the alphabet's letter that is
// being drawn; and what the board shows.
//
// Owns: entry/module/tracing/edit/src/base/strokes.rs.
// Consumers: actions.ts, alphabets.ts, state.ts, main, sidebar. Cases: strokes.test.ts.
import type { Guide, Stroke } from "../../../../../contract/index";
import { MAX_LANE_WIDTH, MAX_STROKES_PER_ITEM, MIN_LANE_WIDTH } from "../../../../../lib/module-body/tracing/validation";
import { moduleImageUrl } from "../../../../../lib/path";
import { deleteStrokePoint, drawnPointsToStroke, moveStrokePoint, strokePoints, type Point } from "../../common/geometry";
import { DEFAULT_LANE_WIDTH } from "../../common/items";
import { STR_BOARD_LABEL } from "../strings";
import { currentItem, moved, save } from "./actions";
import { saveGlyph } from "./alphabets";
import type { AlphabetEditor, Base, BoardProps, ToolMode } from "./state";

/** What the stroke tool works on: the current item, or a letter of the alphabet that is being drawn. */
type ToolTarget = "item" | AlphabetEditor;

interface Drawn {
  readonly strokes: readonly Stroke[];
  readonly lane_width: number;
  readonly guide: Guide | null;
  readonly label: string;
}

const NOTHING: Drawn = { strokes: [], lane_width: DEFAULT_LANE_WIDTH, guide: null, label: "" };

/**
 * Null: the stroke tool is closed.
 * Legacy behavior: edit/src/base/strokes.rs:37-49 (PB-Q-tracing-10): that of an alphabet stays open on every step.
 */
function toolTarget(base: Base): ToolTarget | null {
  const editor = base.alphabetEditor.get();
  if (editor !== null) return editor;
  const isOpen = base.step.get() === "Two" && base.items.get().length > 0 && (base.tab.get() === "upload" || base.editingStrokes.get());
  return isOpen ? "item" : null;
}

/** What the board shows: with the tool closed too, the current item. */
function drawnOn(base: Base): Drawn {
  const editor = base.alphabetEditor.get();
  return (editor === null ? currentItem(base) : editor.alphabet.get().glyphs[editor.index.get()]) ?? NOTHING;
}

/** `isCommit` saves, in the history or on the server; without it only the board follows, while a point is dragged. */
function setTarget(base: Base, strokes: readonly Stroke[], isCommit: boolean, laneWidth: number = drawnOn(base).lane_width): void {
  const target = toolTarget(base);
  if (target === null) return;
  const changed = { strokes: [...strokes], lane_width: laneWidth };
  if (target === "item") {
    const [items, index] = [base.items.get(), base.current.get()];
    const item = items[index];
    base.items.set(item === undefined ? items : items.with(index, { ...item, ...changed }));
    if (isCommit) save(base);
    else refreshBoard(base);
    return;
  }
  const index = target.index.get();
  target.alphabet.update((alphabet) => ({ ...alphabet, glyphs: alphabet.glyphs.map((glyph, i) => (i === index ? { ...glyph, ...changed } : glyph)) }));
  refreshBoard(base);
  if (isCommit) void saveGlyph(target, index);
}

export function toolDown(base: Base, point: Point): void {
  if (base.strokeTool.mode.get() !== "draw" || drawnOn(base).strokes.length >= MAX_STROKES_PER_ITEM) return;
  base.strokeTool.drawing = [point];
  updatePreview(base);
}

export function toolMove(base: Base, point: Point): void {
  if (base.strokeTool.drawing.length === 0) return;
  base.strokeTool.drawing.push(point);
  updatePreview(base);
}

export function toolUp(base: Base): void {
  const points = base.strokeTool.drawing;
  base.strokeTool.drawing = [];
  base.strokeTool.preview.set([]);
  const stroke = drawnPointsToStroke(points);
  const { strokes } = drawnOn(base);
  if (stroke === null || strokes.length >= MAX_STROKES_PER_ITEM) return;
  setTarget(base, [...strokes, stroke], true);
  // Legacy behavior: edit/src/base/strokes.rs:160-168 (PB-Q-tracing-05): selected after the board was refreshed, so the board and
  // the list show the selection only with the next change.
  base.strokeTool.selected.set(strokes.length);
}

function updatePreview(base: Base): void {
  base.strokeTool.preview.set([{ color: 0, points: base.strokeTool.drawing.flatMap(({ x, y }) => [x, y, 0]) }]);
}

/** Only the board follows; commitStrokes saves. */
export function movePoint(base: Base, stroke: number, index: number, to: Point): void {
  const { strokes } = drawnOn(base);
  const old = strokes[stroke];
  const changed = old === undefined ? null : moveStrokePoint(old, index, to);
  if (changed !== null) setTarget(base, strokes.with(stroke, changed), false);
}

/** Saves what movePoint changed. */
export function commitStrokes(base: Base): void {
  setTarget(base, drawnOn(base).strokes, true);
}

/** Legacy behavior: edit/src/base/strokes.rs:206-219 (PB-Q-tracing-06): a stroke that goes with its last points stays selected. */
export function deletePoint(base: Base, stroke: number, index: number): void {
  const { strokes } = drawnOn(base);
  const old = strokes[stroke];
  if (old === undefined) return;
  const shorter = deleteStrokePoint(old, index);
  // A stroke with fewer than two points goes.
  setTarget(base, shorter === null ? strokes.toSpliced(stroke, 1) : strokes.with(stroke, shorter), true);
}

export function selectStroke(base: Base, index: number): void {
  base.strokeTool.selected.set(index);
  refreshBoard(base);
}

export function deleteStroke(base: Base, index: number): void {
  const { strokes } = drawnOn(base);
  if (index >= strokes.length) return;
  base.strokeTool.selected.set(null);
  setTarget(base, strokes.toSpliced(index, 1), true);
}

export function moveStroke(base: Base, from: number, to: number): void {
  const strokes = moved(drawnOn(base).strokes, from, to);
  if (strokes === undefined) return;
  base.strokeTool.selected.set(to);
  setTarget(base, strokes, true);
}

/** Legacy behavior: edit/src/base/strokes.rs:243-246 (PB-Q-tracing-07): the item stays, empty and not complete. */
export function clearStrokes(base: Base): void {
  base.strokeTool.selected.set(null);
  setTarget(base, [], true);
}

export function setLaneWidth(base: Base, laneWidth: number): void {
  setTarget(base, drawnOn(base).strokes, true, Math.min(Math.max(Math.fround(laneWidth), MIN_LANE_WIDTH), MAX_LANE_WIDTH));
}

export function setToolMode(base: Base, mode: ToolMode): void {
  base.strokeTool.mode.setNeq(mode);
  refreshBoard(base);
}

export function setEditingStrokes(base: Base, isEditing: boolean): void {
  base.editingStrokes.setNeq(isEditing);
  base.strokeTool.selected.set(null);
  refreshBoard(base);
}

function isSameBoard(a: BoardProps, b: BoardProps): boolean {
  const isSameList = (x: readonly unknown[], y: readonly unknown[]): boolean => x.length === y.length && x.every((value, i) => value === y[i]);
  return (
    isSameList(a.strokes, b.strokes) &&
    a.handles.length === b.handles.length &&
    a.handles.every((points, i) => isSameList(points, b.handles[i] ?? [])) &&
    a.laneWidth === b.laneWidth &&
    a.guideImage === b.guideImage &&
    a.guideOutline === b.guideOutline &&
    a.label === b.label &&
    a.toolOpen === b.toolOpen &&
    a.editPoints === b.editPoints &&
    a.highlight === b.highlight &&
    a.empty === b.empty
  );
}

/** Works out what the board shows, after any change. */
export function refreshBoard(base: Base): void {
  const toolOpen = toolTarget(base) !== null;
  const { strokes, lane_width: laneWidth, guide, label } = drawnOn(base);
  const image = guide !== null && "Image" in guide ? guide.Image : null;
  const guideImage = image === null ? null : moduleImageUrl(image.lib, image.kind, "Resized", image.id);
  const guideOutline = guide !== null && "Outline" in guide ? guide.Outline : null;
  const editPoints = toolOpen && base.strokeTool.mode.get() === "edit";
  const board: BoardProps = {
    strokes: strokes.map(({ path }) => path),
    laneWidth,
    guideImage,
    guideOutline,
    label: `${STR_BOARD_LABEL}, ${label}`,
    handles: editPoints ? strokes.map((stroke) => strokePoints(stroke).flatMap(({ x, y }) => [x, y])) : [],
    toolOpen,
    editPoints,
    highlight: base.strokeTool.selected.get() ?? -1,
    empty: strokes.length === 0 && guideImage === null && guideOutline === null,
  };
  if (!isSameBoard(base.board.get(), board)) base.board.set(board);
}
