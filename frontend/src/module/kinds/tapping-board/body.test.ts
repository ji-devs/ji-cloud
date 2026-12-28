import { expect, it } from "vitest";
import type { Body, Trace } from "../../../contract/index";
import { tappingBoardBody } from "./body";
import { defaultContent, ellipse } from "./play/base/testing";

const traces = (list: unknown[]): readonly Trace[] | undefined => {
  const body = { tappingBoard: { content: { ...defaultContent("Words"), traces: list } } } as Body;
  const read = tappingBoardBody.tryFromBody(body);
  return read.ok ? read.value.content?.traces : undefined;
};

it.each([
  ["wrong", "Wrong", "rect", "Rect", [0.1, 0.2]],
  ["correct", "Correct", "ellipse", "Ellipse", [0.1, 0.2]],
  ["regular", "Regular", "path", "Path", [[0, 0], [0.1, 0.2]]],
  ["regular", "Regular", "pathCommands", "PathCommands", [["ClosePath", true]]],
])("reads the older names %s and %s of a trace", (oldKind, kind, oldShape, shape, points) => {
  const other = { ...ellipse({ text: "Cat" }) };
  expect(traces([{ ...other, kind: oldKind, shape: { [oldShape]: points } }, other])).toEqual([{ ...other, kind, shape: { [shape]: points } }, other]);
});

it("reads a module without content", () => {
  expect(tappingBoardBody.tryFromBody({ tappingBoard: { content: null } })).toEqual({ ok: true, value: { content: null } });
});

it("refuses content without play settings", () => {
  const { play_settings: _settings, ...content } = defaultContent("Words");
  expect(tappingBoardBody.tryFromBody(JSON.parse(JSON.stringify({ tappingBoard: { content } })) as Body).ok).toBe(false);
});
