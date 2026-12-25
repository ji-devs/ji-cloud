// Ask Questions: one area at a time is the answer to a spoken question.
//
// Owns: entry/module/legacy/play/src/base/activities/ask_questions/state.rs. Wrong clicks play a sound and, at last, show
// the area; the right one plays its sound and the next question comes after it.
// Consumers: ask-questions.tsx, actions.ts. Cases: ask-questions.test.tsx.
import type { AskQuestions as RawAskQuestions, QuestionItem as RawQuestionItem } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Base } from "../../state";
import { createHotspot, type Hotspot } from "../common/hotspot/state";
import { start } from "./actions";

/** "WaitingNext": the answer's sound plays, and clicks count for nothing. */
export type Phase = "Play" | "Hint" | "WaitingNext";

export interface AskQuestions {
  readonly base: Base;
  /** The questions still to come, the next one last. */
  readonly itemBank: RawQuestionItem[];
  readonly item: Mutable<QuestionItem>;
  readonly phase: Mutable<Phase>;
  wrongCount: number;
}

export interface QuestionItem {
  readonly base: Base;
  readonly raw: RawQuestionItem;
  readonly hotspot: Hotspot;
  reAskTimer: ReturnType<typeof setTimeout> | undefined;
  /** How often it was asked again because nobody did anything. */
  idleAsks: number;
}

export function createQuestionItem(base: Base, raw: RawQuestionItem): QuestionItem {
  return { base, raw, hotspot: createHotspot(raw.hotspot), reAskTimer: undefined, idleAsks: 0 };
}

/** No questions at all is a crash; ../state.ts does not ask for that. */
export function createAskQuestions(base: Base, raw: RawAskQuestions): AskQuestions {
  const itemBank = raw.items.toReversed();
  const first = unwrapJi(itemBank.pop());
  const state: AskQuestions = { base, itemBank, item: createMutable(createQuestionItem(base, first)), phase: createMutable<Phase>("Play"), wrongCount: 0 };
  base.startListeners.push(() => start(state));
  return state;
}
