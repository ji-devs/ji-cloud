import { expect, it } from "vitest";
import { isResizePage, isScrollablePage, type ModulePageKind } from "./page-kind";

it.each<[ModulePageKind, boolean, boolean]>([
  ["Empty", false, false],
  ["GridPlain", false, false],
  ["GridResize", true, false],
  ["GridResizeScrollable", true, true],
  ["GridResizePreview", true, false],
  ["Iframe", true, false],
])("%s: waits for a size %s, scrolls %s", (kind, resize, scrollable) => {
  expect([isResizePage(kind), isScrollablePage(kind)]).toEqual([resize, scrollable]);
});
