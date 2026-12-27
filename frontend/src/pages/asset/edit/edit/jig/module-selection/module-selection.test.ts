// Which kinds the picker offers, and the string that a drop gives a spot.
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { dropZoneRef } from "../../../../../../lib/drag";
import { editorWith, module } from "../../testing";
import { SHAKE_TIME } from "./item/edit-module-card";
import { createModuleSelection, drop, isEmptyJig, offeredKinds, startDrag } from "./state";

afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint");
});

describe("offeredKinds", () => {
  it("leaves the kinds that are not released out of the release build only", () => {
    for (const target of ["local", "sandbox"] as const) expect(offeredKinds(target)).toHaveLength(16);
    const release = offeredKinds("release");
    expect(release).toHaveLength(11);
    expect(release).not.toContain("Tracing");
    expect(release).not.toContain("WordPuzzles");
    expect(release).not.toContain("AlefBetWheel");
    expect(release).not.toContain("ShoreshWheel");
  });
});

it("a JIG is empty when it has places and none is taken; without places it is still loading", () => {
  const empty = (modules: Parameters<typeof editorWith>[0]): boolean => {
    const editor = editorWith(modules);
    flush();
    return isEmptyJig(editor);
  };
  expect([empty([]), empty([null, null]), empty([null, module(1, "Poster"), null])]).toEqual([false, true, false]);
});

it("a drop hands the kind's id to the zone under the pointer and ends the drag", () => {
  const got: string[] = [];
  const zone = document.createElement("div");
  dropZoneRef({ onDrop: (data) => got.push(data) })(zone);
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => zone });
  const state = createModuleSelection(editorWith([]));
  startDrag(state, "CardQuiz", document.createElement("div"), 5, 5);
  const drag = state.drag.get();
  expect(drag?.data).toBe("CardQuiz");
  if (drag !== null) drop(state, drag, 50, 50);
  expect(got).toEqual(["card-quiz"]);
  expect(state.drag.get()).toBeNull();
});

it("a card shakes for a second", () => {
  expect(SHAKE_TIME).toBe(1000);
});
