import { expect, it } from "vitest";
import { deleteIndex, moveForward } from "../../../../systems/stickers/actions";
import { addTrace, changeTrace, deleteTrace } from "../../../../systems/traces/edit/actions";
import { AUDIO, item, target, TRACE } from "../../play/base/testing";
import { setDragItemAudio, setDragItemDeselected, setDragItemSelected, updateTargets } from "./actions";
import { createTestBase } from "./testing";

const INTERACTIVE = { Interactive: { audio: null, target_transform: null } };

it("lets an item be dragged when it is chosen, and saves that once", () => {
  const { base, saves } = createTestBase({ items: [item("a", "Static"), item("b", "Static")] });
  setDragItemSelected(base, 1);
  setDragItemSelected(base, 1);
  expect(saves.map(({ items }) => items.map(({ kind }) => kind))).toEqual([["Static", INTERACTIVE]]);
  expect(base.dragItemSelectedIndex.get()).toBe(1);
});

it("drops the audio and the targets of an item that is no longer dragged", () => {
  const { base, last, saves } = createTestBase({ items: [item("a", { Interactive: { audio: AUDIO, target_transform: null } })], item_targets: [target(0, 0)] });
  setDragItemSelected(base, 0);
  setDragItemDeselected(base, 0);
  expect(last()).toMatchObject({ items: [{ kind: "Static" }] });
  expect(last()).not.toHaveProperty("item_targets");
  expect([base.dragItemSelectedIndex.get(), base.stickerTargets.get().length]).toEqual([null, 0]);
  setDragItemDeselected(base, 0);
  expect(saves).toHaveLength(1);
});

it("saves and removes the audio of an item that can be dragged, and crashes on another", () => {
  const { base, saves } = createTestBase({ items: [item("a", "Interactive"), item("b", "Static")] });
  setDragItemAudio(base, 0, AUDIO);
  setDragItemAudio(base, 0, null);
  expect(saves.map(({ items }) => items[0]?.kind)).toEqual([{ Interactive: { audio: AUDIO, target_transform: null } }, INTERACTIVE]);
  expect(() => setDragItemAudio(base, 1, AUDIO)).toThrow("failed to get interactive data!");
});

it("leaves an empty list of targets out of the module", () => {
  const { base, last } = createTestBase({ item_targets: [target(0, 0)] });
  updateTargets(base, [target(1, 2)]);
  expect(last()?.item_targets).toEqual([target(1, 2)]);
  updateTargets(base, []);
  expect(last()).not.toHaveProperty("item_targets");
});

it("follows the traces with its areas, and the targets keep their own", () => {
  const { base, last, saves } = createTestBase({ items: [item("a", "Interactive"), item("b", "Interactive")], target_areas: [{ trace: TRACE }, { trace: { ...TRACE, kind: "Correct" } }], item_targets: [target(0, 1), target(1, 0)] });
  const areas = () => base.targetAreas.get().map(({ trace }) => trace);
  const round = { ...TRACE, shape: { Ellipse: [0.1, 0.1] as [number, number] } };
  addTrace(base.traces, round);
  expect(last()?.target_areas).toHaveLength(3);
  expect(areas()[2]).toEqual(round);
  changeTrace(base.traces, 0, round);
  expect(last()?.target_areas[0]).toEqual({ trace: round });
  deleteTrace(base.traces, 0);
  expect(last()?.target_areas).toEqual([{ trace: { ...TRACE, kind: "Correct" } }, { trace: round }]);
  expect(areas()).toEqual(last()?.target_areas.map(({ trace }) => trace));
  expect(last()?.item_targets).toEqual([target(0, 0)]);
  expect(base.stickerTargets.get().map(({ traceIdx }) => traceIdx)).toEqual([0]);
  expect(saves).toHaveLength(3);
});

it("follows the items with the targets when one is deleted or moved, as one step", () => {
  const { base, history, last } = createTestBase({
    items: [item("a", "Interactive"), item("b", "Interactive"), item("c", "Interactive")],
    item_targets: [target(0, 0), target(1, 1), target(2, 2)],
  });
  const indexes = () => last()?.item_targets?.map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx]);
  moveForward(base.stickers, 0);
  expect(indexes()).toEqual([[1, 0], [0, 1], [2, 2]]);
  deleteIndex(base.stickers, 0);
  expect(indexes()).toEqual([[0, 0], [1, 2]]);
  expect(base.stickerTargets.get().map(({ stickerIdx, traceIdx }) => [stickerIdx, traceIdx])).toEqual(indexes());
  const deleted = history.getCurrent();
  history.undo();
  expect(history.getCurrent().content?.items).toHaveLength(3);
  expect(history.getCurrent().content?.item_targets).toHaveLength(3);
  history.redo();
  expect(history.getCurrent()).toEqual(deleted);
});
