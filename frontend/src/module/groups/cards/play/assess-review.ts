// Assess & Review JIGs: which of a card module's pairs this play uses.
//
// Owns: components/src/module/_groups/cards/play/assess_review.rs. The JIG player deals the bank's questions out to
// the activities and passes each module its question ids in the iframe URL (contract AssessReviewDeal). A card module
// keeps all the bank's pairs, with question_ids parallel to them; this finds the dealt ones.
// Consumers: the four card players.
// Cases: assess-review.test.ts.
import type { CardPair, QuestionId } from "../../../../contract/index";
import { assessReviewDealFromUrl } from "../../../../lib/iframe";

/**
 * The indices (into the pairs) of the pairs dealt to this module in this play, in deal order. Undefined when there is
 * no deal in the URL: the module then plays as usual. Ids that have no pair are ignored.
 */
export function dealtPairIndices(questionIds: readonly QuestionId[], pairs: readonly CardPair[]): number[] | undefined {
  const deal = assessReviewDealFromUrl();
  return deal === undefined ? undefined : indicesFor(deal.question_ids, questionIds).filter((at) => at < pairs.length);
}

/** The indices of `dealt` in `questionIds`, in deal order. */
export function indicesFor(dealt: readonly QuestionId[], questionIds: readonly QuestionId[]): number[] {
  return dealt.map((id) => questionIds.indexOf(id)).filter((at) => at !== -1);
}

/** The question id of the pair at `at`, if the module has question ids. */
export function questionId(questionIds: readonly QuestionId[], at: number): QuestionId | undefined {
  return questionIds[at];
}

/** The text of a pair's second card (the answer), lowercased, for comparing answers. */
export function answerKey(pair: CardPair): string | undefined {
  const content = pair[1].card_content;
  // str::trim removes White_Space, which String.prototype.trim does not match exactly (it also removes U+FEFF).
  return "Text" in content ? content.Text.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, "").toLowerCase() : undefined;
}
