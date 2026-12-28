// A Find the Answer module that is edited, over a real history, for the tests of the editor.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/find-answer/edit/base. Cases: none of its own.
import { vi } from "vitest";
import type { AssetId, FindAnswerContent } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../shell/edit/testing";
import type { RawData, Step } from "../../body";
import { defaultContent } from "../../play/base/testing";
import * as debug from "../debug";
import { createBase } from "./state";

/** debug.init runs once per page, and a test file is one page. */
let isDebugSet = false;

export function createTestBase(content: Partial<FindAnswerContent> = {}, step: Step = "Three", assetId: AssetId = JIG_ID) {
  if (!isDebugSet) debug.init(JIG_ID);
  isDebugSet = true;
  const raw: RawData = { content: { ...defaultContent("Family"), ...content } };
  /** What was saved, in order. */
  const saves: FindAnswerContent[] = [];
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
    themeId: createMutable(raw.content?.base.theme ?? "Chalkboard"),
    assetId,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw,
    source: "Load",
    history,
    moduleKind: "FindAnswer",
  });
  return { base, history, step: stepMutable, saves, last: () => saves.at(-1) };
}

/** What the page of a sidebar asks of the browser. */
export function stubSidebar(): void {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  // The searches never answer.
  vi.stubGlobal("fetch", () => new Promise<Response>(() => undefined));
}
