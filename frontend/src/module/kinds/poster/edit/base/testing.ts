// A Talking Poster that is edited, over a real history, for the tests of the editor.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/poster/edit/base. Cases: none of its own.
import type { PosterContent } from "../../../../../contract/index";
import { defaultPosterPlaySettings } from "../../../../../lib/module-body/poster";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { createMutable } from "../../../../../lib/mutable";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../shell/edit/testing";
import type { RawData, Step } from "../../body";
import * as debug from "../debug";
import { createBase } from "./state";

/** debug.init runs once per page, and a test file is one page. */
let isDebugSet = false;

export const CONTENT: PosterContent = {
  editor_state: { step: "One", steps_completed: [] },
  base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr("Hello") }] },
  mode: "Poster",
  audio: null,
  play_settings: defaultPosterPlaySettings(),
};

export function createTestBase(content: Partial<PosterContent> = {}, step: Step = "Two") {
  if (!isDebugSet) debug.init(JIG_ID);
  isDebugSet = true;
  const raw: RawData = { content: { ...CONTENT, ...content } };
  /** What was saved, in order. */
  const saves: PosterContent[] = [];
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
    themeId: createMutable(raw.content?.base.theme ?? "Blank"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw,
    source: "Load",
    history,
    moduleKind: "Poster",
  });
  return { base, history, step: stepMutable, saves, last: () => saves.at(-1) };
}
