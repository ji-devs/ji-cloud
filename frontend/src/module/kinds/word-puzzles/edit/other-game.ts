// "Use this content in": the same words as the other game, as an activity of its own.
//
// Consumers: ./state.ts. Cases: other-game.test.ts.
import type { WordPuzzlesMode } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { ownInstructions } from "../../../../lib/module-body/word-puzzles/domain";
import type { OtherMode } from "../../../shell/edit/entry/strategy";
import { wordPuzzlesBody, type Mode, type RawData } from "../body";

/** None in an Assess & Review JIG: its sidebar changes the game. */
export function otherGames(raw: RawData): readonly OtherMode<RawData, Mode>[] {
  const content = unwrapJi(raw.content);
  if ((content.assess_review ?? null) !== null) return [];
  const mode: WordPuzzlesMode = content.mode === "WordSearch" ? "Crossword" : "WordSearch";
  return [{ mode, make: () => inMode(raw, mode) }];
}

/** The content for the other game, opened at its first step. */
function inMode(raw: RawData, mode: WordPuzzlesMode): RawData {
  const content = structuredClone(unwrapJi(raw.content));
  content.base.instructions = ownInstructions(content.base.instructions, content.mode, content.topic);
  const { steps } = wordPuzzlesBody;
  const { steps_completed: done } = content.editor_state;
  content.editor_state = { step: steps.default, steps_completed: done.filter((step) => step !== steps.preview) };
  return { content: { ...content, mode } };
}
