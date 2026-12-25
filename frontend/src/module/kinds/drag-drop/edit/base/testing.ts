// A Drag & Drop module that is edited, over a real history, for the tests of the editor.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/drag-drop/edit/base. Cases: none of its own.
import type { DragDropContent } from "../../../../../contract/index";
import { defaultDragDropContent } from "../../../../../lib/module-body/drag-drop";
import { createMutable } from "../../../../../lib/mutable";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../shell/edit/testing";
import type { RawData, Step } from "../../body";
import * as debug from "../debug";
import { createBase } from "./state";

/** debug.init runs once per page, and a test file is one page. */
let isDebugSet = false;

export function createTestBase(content: Partial<DragDropContent> = {}, step: Step = "Three") {
  if (!isDebugSet) debug.init(JIG_ID);
  isDebugSet = true;
  const raw: RawData = { content: { ...defaultDragDropContent("Sorting", "Chalkboard"), ...content } };
  /** What was saved, in order. */
  const saves: DragDropContent[] = [];
  const history = createHistoryState(
    raw,
    (value) => {
      if (value.content !== null) saves.push(structuredClone(value.content));
    },
    () => undefined,
  );
  const stepMutable = createMutable<Step>(step);
  const base = createBase({
    step: stepMutable,
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    themeId: createMutable(raw.content?.theme ?? "Chalkboard"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw,
    source: "Load",
    history,
    moduleKind: "DragDrop",
  });
  return { base, history, step: stepMutable, saves, last: () => saves.at(-1) };
}
