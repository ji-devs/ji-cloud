import { expect, it } from "vitest";
import type { Body, TracingContent } from "../../../contract/index";
import { tracingBody } from "./body";

const { content } = tracingBody.newWithModeAndTheme(null, "Chalkboard");
if (content === null) throw new Error("no content");
const stored: TracingContent = { ...content, editor_state: { step: "Two", steps_completed: ["One"] } };

it("reads a saved body as it is", () => {
  const read = (value: TracingContent | null) => tracingBody.tryFromBody(tracingBody.asBody({ content: value }));
  expect(read(stored)).toEqual({ ok: true, value: { content: stored } });
  expect(read(null)).toEqual({ ok: true, value: { content: null } });
});

it.each([
  ["none", undefined],
  ["null", null],
  ["an empty one", {}],
  ["one without steps_completed", { step: "Two" }],
  ["an unknown step", { step: "Five", steps_completed: [] }],
  ["an unknown completed step", { step: "Two", steps_completed: ["Five"] }],
])("refuses content with a wrong editor state: %s", (_, editor_state) => {
  const body = JSON.parse(JSON.stringify({ tracing: { content: { ...stored, editor_state } } })) as Body;
  expect(() => tracingBody.tryFromBody(body)).toThrow();
});
