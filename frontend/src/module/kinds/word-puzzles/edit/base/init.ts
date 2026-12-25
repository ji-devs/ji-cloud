// The sections of the Word Puzzles editor for a new base: on load, after the choice of a game, and on undo and redo.
//
// Owns: init_from_raw of entry/module/word-puzzles/edit/src/base/actions.rs, and the states of main, sidebar and overlay,
// which hold only the base. Consumers: ../state.ts. Cases: actions.test.ts.
import { createComponent } from "@solidjs/web";
import { createFooter } from "../../../../groups/design/edit/kind/base/footer/state";
import { createHeader } from "../../../../groups/design/edit/kind/base/header/state";
import { createSidebarState } from "../../../../groups/design/edit/kind/base/sidebar/state";
import type { BaseInit, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { RawData, Step } from "../../body";
import { AGE_BAND_LABEL } from "../../../../../lib/module-body/word-puzzles/domain";
import { hasQueryParam, settings as debugSettings } from "../debug";
import { ensureLayouts, regenerate, syncDefaultInstructions } from "./actions";
import { Main, MainBackground } from "./main/main";
import { Overlay } from "./overlay/overlay";
import { WordPuzzlesSidebar } from "./sidebar/sidebar";
import { createBase, type Base } from "./state";
import { probeSuggestions } from "./suggest";

export function initFromRaw(args: BaseInitFromRawArgs<RawData, Step>): BaseInit<Step, Base> {
  const isDebug = args.source === "ForceRaw";
  const base = createBase(args);
  // The debug URL with ?fresh: the moment after words were suggested.
  if (isDebug && hasQueryParam("fresh")) {
    const { text, age } = base.topic.get();
    base.suggest.set({ kind: "Suggested", count: base.words.get().length, topic: text, age: AGE_BAND_LABEL[age] });
    base.noteClosed.set(false);
  }
  // Undo and redo start from the history, so they add nothing to it.
  const isNew = args.source !== "History";
  if (base.assessReview) {
    // The sample grid is never saved, so every base makes its own.
    regenerate(base);
    if (isNew) syncDefaultInstructions(base);
  } else {
    if (isNew) {
      // Legacy behavior: edit/src/base/actions.rs:60-68 (PB-Q-word-puzzles-07, PB-Q-word-puzzles-15).
      ensureLayouts(base);
      syncDefaultInstructions(base);
    }
    probeSuggestions(base);
  }
  const sidebar = createSidebarState(base);
  return {
    forceStep: isDebug ? debugSettings().step : undefined,
    base,
    main: { render: () => createComponent(Main, { base }), renderBg: () => createComponent(MainBackground, { base }) },
    sidebar: { render: () => createComponent(WordPuzzlesSidebar, { state: sidebar }), tabKind: () => sidebar.tabKind.signal() },
    header: createHeader(),
    footer: createFooter(),
    overlay: { render: () => createComponent(Overlay, { base }) },
  };
}
