import { expect, it } from "vitest";
import { addTrace, deleteTrace, duplicateTrace, setTraceAudio, setTraceText } from "../../../../systems/traces/edit/actions";
import { AUDIO, ellipse } from "../../play/base/testing";
import { createTestBase } from "./testing";

const [CAT, DOG] = [ellipse({ audio: AUDIO, text: "Cat" }), ellipse({ text: "Dog" })];

it("saves an area that is drawn, with the kind it was drawn as", () => {
  const { base, last } = createTestBase({ traces: [CAT] });
  addTrace(base.traces, DOG);
  expect(last()?.traces).toEqual([CAT, DOG]);
});

it("saves the audio and the label of the area they are for", () => {
  const { base, last } = createTestBase({ traces: [CAT, DOG] });
  setTraceText(base.traces, 1, null);
  setTraceAudio(base.traces, 1, AUDIO);
  expect(last()?.traces).toEqual([CAT, { ...DOG, text: null, audio: AUDIO }]);
});

it("keeps the preview of each area with it when another one goes, and gives a copy one of its own", () => {
  const { base, last } = createTestBase({ traces: [CAT, DOG] });
  const [first, second] = base.tracesMeta.get();
  duplicateTrace(base.traces, 0);
  expect(base.tracesMeta.get()).toHaveLength(3);
  deleteTrace(base.traces, 0);
  expect(last()?.traces.map(({ text }) => text)).toEqual(["Dog", "Cat"]);
  expect(base.tracesMeta.get()[0]).toBe(second);
  expect(base.tracesMeta.get()).not.toContain(first);
});

it("makes one undo step of each change", () => {
  const { base, history } = createTestBase({ traces: [CAT] });
  addTrace(base.traces, DOG);
  deleteTrace(base.traces, 0);
  const undone = [1, 2].map(() => {
    history.undo();
    return history.getCurrent().content?.traces.map(({ text }) => text);
  });
  expect(undone).toEqual([["Cat", "Dog"], ["Cat"]]);
  expect(history.undoable()).toBe(false);
});
