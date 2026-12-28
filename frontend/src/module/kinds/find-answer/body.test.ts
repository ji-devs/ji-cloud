import { expect, it } from "vitest";
import type { Body, Trace } from "../../../contract/index";
import { findAnswerBody } from "./body";
import { defaultContent, ellipse, question } from "./play/base/testing";

const traces = (list: unknown[]): readonly Trace[] | undefined => {
  const body = { findAnswer: { content: { ...defaultContent("Family"), questions: [question(), { ...question(), traces: list }] } } } as Body;
  const read = findAnswerBody.tryFromBody(body);
  return read.ok ? read.value.content?.questions[1]?.traces : undefined;
};

it.each([
  ["wrong", "Wrong", "rect", "Rect", [0.1, 0.2]],
  ["correct", "Correct", "ellipse", "Ellipse", [0.1, 0.2]],
  ["regular", "Regular", "path", "Path", [[0, 0], [0.1, 0.2]]],
  ["regular", "Regular", "pathCommands", "PathCommands", [["ClosePath", true]]],
])("reads the older names %s and %s of a question's area", (oldKind, kind, oldShape, shape, points) => {
  const other = ellipse({ text: "Cat" });
  expect(traces([{ ...other, kind: oldKind, shape: { [oldShape]: points } }, other])).toEqual([{ ...other, kind, shape: { [shape]: points } }, other]);
});

it("reads a module without content", () => {
  expect(findAnswerBody.tryFromBody({ findAnswer: { content: null } })).toEqual({ ok: true, value: { content: null } });
});

it.each(["play_settings", "question_field"])("refuses content without %s", (field) => {
  const content = { ...defaultContent("Family"), [field]: undefined };
  expect(findAnswerBody.tryFromBody(JSON.parse(JSON.stringify({ findAnswer: { content } })) as Body)).toEqual({ ok: false, error: `missing field \`${field}\`` });
});

it("refuses play settings without an ordering", () => {
  const content = { ...defaultContent("Family"), play_settings: { n_attempts: 3, time_limit: null } };
  expect(findAnswerBody.tryFromBody(JSON.parse(JSON.stringify({ findAnswer: { content } })) as Body)).toEqual({ ok: false, error: "missing field `ordering`" });
});
