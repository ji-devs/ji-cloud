import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { point } from "../../common/geometry";
import { addUploadItem, selectItem } from "./actions";
import { openAlphabetEditor } from "./alphabets";
import { clearStrokes, commitStrokes, deletePoint, deleteStroke, movePoint, moveStroke, refreshBoard, selectStroke, setEditingStrokes, setLaneWidth, setToolMode, toolDown, toolMove, toolUp } from "./strokes";
import { alphabet, createTestBase, glyph, item, LINE, stubApi } from "./testing";

vi.mock(import("../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));
const OTHER = { path: "M100 100 L900 100" };
const CORNER = { path: "M100 100 L500 100 L900 900" };

beforeEach(() => void stubApi(() => undefined));
afterEach(() => vi.unstubAllGlobals());

function editing(strokes = [LINE, OTHER]) {
  const test = createTestBase({ items: [item("A", { strokes })] });
  setEditingStrokes(test.base, true);
  const paths = (): (string | undefined)[] => test.base.board.get().strokes.slice();
  return { ...test, paths };
}

function draw(base: Parameters<typeof toolDown>[0], ...points: [number, number][]): void {
  points.forEach(([x, y], i) => (i === 0 ? toolDown : toolMove)(base, point(x, y)));
  toolUp(base);
}

it("the board shows the current item, and is open for drawing only while the strokes are edited", () => {
  const { base, step } = createTestBase({ items: [item("A"), item("B", { strokes: [], lane_width: 100, guide: { Outline: "M0 0 L1 1" } })] });
  expect(base.board.get()).toMatchObject({ strokes: [LINE.path], laneWidth: 160, label: "Tracing board, A", toolOpen: false, highlight: -1, empty: false, handles: [] });
  selectItem(base, 1);
  expect(base.board.get()).toMatchObject({ strokes: [], laneWidth: 100, label: "Tracing board, B", guideOutline: "M0 0 L1 1", empty: false });
  setEditingStrokes(base, true);
  expect(base.board.get().toolOpen).toBe(true);
  step.set("Three");
  refreshBoard(base);
  expect(base.board.get().toolOpen).toBe(false);
  expect(createTestBase().base.board.get()).toMatchObject({ empty: true, label: "Tracing board, " });
});

it("a refresh that changes nothing does not touch the board", () => {
  const { base } = editing();
  const before = base.board.get();
  refreshBoard(base);
  expect(base.board.get()).toBe(before);
});

it("draws a stroke, saves it once, and marks it", () => {
  const { base, saves, last } = editing([LINE]);
  toolDown(base, point(100, 100));
  toolMove(base, point(400, 100));
  expect(base.strokeTool.preview.get()).toEqual([{ color: 0, points: [100, 100, 0, 400, 100, 0] }]);
  expect(saves).toHaveLength(0);
  toolUp(base);
  expect([saves.length, last()?.items[0]?.strokes.length, base.strokeTool.preview.get()]).toEqual([1, 2, []]);
  expect([base.strokeTool.selected.get(), base.board.get().highlight]).toEqual([1, 1]);
});

it("a tap, a thirteenth stroke, and drawing while points are edited make nothing", () => {
  const { base, saves } = editing(Array.from({ length: 11 }, () => LINE));
  draw(base, [100, 100]);
  expect(saves).toHaveLength(0);
  draw(base, [100, 100], [300, 300]);
  draw(base, [100, 100], [300, 300]);
  expect([saves.length, base.board.get().strokes.length]).toEqual([1, 12]);
  const other = editing();
  setToolMode(other.base, "edit");
  draw(other.base, [100, 100], [300, 300]);
  expect(other.saves).toHaveLength(0);
});

it("moves a point on the board and saves it when it is let go", () => {
  const { base, saves, last } = editing([CORNER]);
  setToolMode(base, "edit");
  expect(base.board.get().handles).toEqual([[100, 100, 500, 100, 900, 900]]);
  movePoint(base, 0, 1, point(600, 200));
  expect([base.board.get().handles, saves.length]).toEqual([[[100, 100, 600, 200, 900, 900]], 0]);
  commitStrokes(base);
  expect([saves.length, last()?.items[0]?.strokes]).toEqual([1, [{ path: base.board.get().strokes[0] }]]);
  movePoint(base, 4, 0, point(0, 0));
  expect(base.board.get().strokes).toHaveLength(1);
});

it("a stroke goes with its last two points, and its selection too", () => {
  const { base } = editing([CORNER, LINE]);
  selectStroke(base, 0);
  deletePoint(base, 0, 1);
  expect(base.board.get().strokes).toHaveLength(2);
  deletePoint(base, 0, 0);
  expect([base.board.get().strokes, base.board.get().highlight]).toEqual([[LINE.path], -1]);
});

it("orders, deletes and clears", () => {
  const { base, paths, last } = editing([LINE, OTHER, CORNER]);
  moveStroke(base, 0, 2);
  expect([paths(), base.board.get().highlight]).toEqual([[OTHER.path, CORNER.path, LINE.path], 2]);
  deleteStroke(base, 1);
  expect([paths(), base.board.get().highlight]).toEqual([[OTHER.path, LINE.path], -1]);
  deleteStroke(base, 9);
  clearStrokes(base);
  expect([paths(), base.board.get().empty, last()?.items[0]?.strokes]).toEqual([[], true, []]);
  // A letter that is left empty gets its own strokes back.
  setEditingStrokes(base, false);
  expect(last()?.items[0]?.strokes).toHaveLength(3);
});

it.each([
  [40, 60],
  [120, 120],
  [900, 260],
])("a lane of %i is %i", (asked, laneWidth) => {
  const { base, last } = editing();
  setLaneWidth(base, asked, true);
  expect([base.board.get().laneWidth, last()?.items[0]?.lane_width]).toEqual([laneWidth, laneWidth]);
});

it("a lane that is being dragged shows on the board, and is saved when it is let go", () => {
  const { base, saves } = editing();
  setLaneWidth(base, 100, false);
  expect([base.board.get().laneWidth, saves.length]).toEqual([100, 0]);
});

it("another shape is drawn, also after points were edited", () => {
  const { base } = createTestBase({ source: "Upload", items: [item("Shape 1")] });
  setToolMode(base, "edit");
  addUploadItem(base);
  expect([base.strokeTool.mode.get(), base.board.get().editPoints]).toEqual(["draw", false]);
});

it("a shared alphabet can only be drawn on the Content step", () => {
  const { base, step } = createTestBase({ items: [item("A")] });
  openAlphabetEditor(base, alphabet([glyph("Б")]));
  expect(base.board.get()).toMatchObject({ toolOpen: true, label: "Tracing board, Б" });
  step.set("Three");
  refreshBoard(base);
  expect(base.board.get()).toMatchObject({ toolOpen: false, label: "Tracing board, A" });
});

it("the tool is always open for an uploaded shape", () => {
  const { base } = createTestBase({ source: "Upload" });
  expect(base.board.get().toolOpen).toBe(false);
  addUploadItem(base);
  expect(base.board.get()).toMatchObject({ toolOpen: true, empty: true, label: "Tracing board, Shape 1" });
});
