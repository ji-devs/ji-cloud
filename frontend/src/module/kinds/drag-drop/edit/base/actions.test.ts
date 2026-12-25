import { expect, it } from "vitest";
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

it("drops the audio of an item that is no longer dragged, and keeps its targets", () => {
  const { base, last, saves } = createTestBase({ items: [item("a", { Interactive: { audio: AUDIO, target_transform: null } })], item_targets: [target(0, 0)] });
  setDragItemSelected(base, 0);
  setDragItemDeselected(base, 0);
  expect(last()).toMatchObject({ items: [{ kind: "Static" }], item_targets: [target(0, 0)] });
  expect([base.dragItemSelectedIndex.get(), base.stickerTargets.get().length]).toEqual([null, 1]);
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

it("follows the traces with its areas, and does not count the targets anew", () => {
  const { base, last, saves } = createTestBase({ target_areas: [{ trace: TRACE }, { trace: { ...TRACE, kind: "Correct" } }], item_targets: [target(0, 1)] });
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
  expect(last()?.item_targets).toEqual([target(0, 1)]);
  expect(saves).toHaveLength(3);
});
