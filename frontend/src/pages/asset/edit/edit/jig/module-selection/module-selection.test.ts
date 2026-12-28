// Which kinds the picker offers, and the string that a drop gives a spot.
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { ModuleKind } from "../../../../../../contract/index";
import { dropZoneRef } from "../../../../../../lib/drag";
import { editorWith, module } from "../../testing";
import { SHAKE_TIME } from "./item/edit-module-card";
import { createModuleSelection, drop, isEmptyJig, offeredKinds, startDrag } from "./state";

const page = vi.hoisted((): { hidden: ModuleKind[] } => ({ hidden: [] }));
vi.mock("../../../../../../lib/visibility", () => ({ isModuleVisible: (kind: ModuleKind) => !page.hidden.includes(kind) }));

afterEach(() => {
  page.hidden = [];
  Reflect.deleteProperty(document, "elementFromPoint");
});

it("offers the kinds that are not hidden", () => {
  expect(offeredKinds()).toHaveLength(18);
  page.hidden = ["Memory", "Tracing"];
  expect(offeredKinds()).toHaveLength(16);
  expect(offeredKinds()).not.toContain("Memory");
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
