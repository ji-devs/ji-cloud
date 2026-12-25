// The details of one played activity, as the table shows them when a session is open
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/modules/*.rs and dom.rs render_session).
//
// Consumers: session-details. Cases: results.test.ts.
// Legacy behavior: "Tries" is one more than the failed tries (modules/card_quiz.rs:51, PB-Q-classroom-28), except in
// Tracing, which shows the finished tries (modules/tracing.rs:37, PB-Q-classroom-36).
// Legacy behavior: the cards of a Matching round and the items of Drag & Drop have no fixed order in the old page (a
// hash map; modules/matching.rs:19, modules/drag_drop.rs:14, PB-Q-classroom-16). Here they are in ascending order.
import {
  extractWysiwygText,
  type CardContent,
  type CardPair,
  type DragDropContent,
  type Image,
  type JigPlaySessionModule,
  type ModuleResponse,
  type Result,
  type TracingContent,
} from "../../../contract/index";
import { rethrowIfCrash, unwrapOkJi, unwrapSome } from "../../../lib/crash";

const STR_TRIES = "Tries ";
const STR_BEST = "Best ";
const STR_WORDS = "Words ";
const STR_HINTS = "Hints ";
const STR_NEVER_FINISHED = "—";
const STR_UNKNOWN = "?";
const STR_EMBED = "Embed";

export type Answer =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "label"; readonly text: string }
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "image"; readonly image: Image }
  /** A card without an image. */
  | { readonly kind: "empty" };

export interface Figure {
  readonly label: string;
  readonly value: string;
}

export interface ResultItem {
  /** Absent in Word Puzzles, which has only figures. */
  readonly answer?: Answer;
  readonly figures: readonly Figure[];
}

export interface ResultBlock {
  /** The number of the round, in the kinds that have rounds. */
  readonly round?: number;
  readonly items: readonly ResultItem[];
}

const UNKNOWN: Answer = { kind: "text", text: STR_UNKNOWN };

const tries = (failedTries: number): Figure => ({ label: STR_TRIES, value: String(failedTries + 1) });
const best = (score: number | null): Figure => ({ label: STR_BEST, value: score === null ? STR_NEVER_FINISHED : `${score}%` });

function cardAnswer(content: CardContent): Answer {
  if ("Text" in content) return { kind: "paragraph", text: content.Text };
  return content.Image === null ? { kind: "empty" } : { kind: "image", image: content.Image };
}

function pairAnswer(pairs: readonly CardPair[], index: number): Answer {
  const pair = pairs[index];
  return pair === undefined ? UNKNOWN : cardAnswer(pair[0].card_content);
}

/** Legacy behavior: a text that is no rich text is a crash (modules/drag_drop.rs:57-67, PB-Q-classroom-27). */
function stickerText(value: string): string {
  let text: Result<string, unknown>;
  try {
    text = { ok: true, value: extractWysiwygText(value) };
  } catch (error) {
    rethrowIfCrash(error);
    text = { ok: false, error };
  }
  return unwrapOkJi(text);
}

function itemAnswer(content: DragDropContent, index: number): Answer {
  const sticker = content.items[index]?.sticker;
  if (sticker === undefined) return UNKNOWN;
  if ("Sprite" in sticker) return { kind: "image", image: sticker.Sprite.image };
  return { kind: "text", text: "Text" in sticker ? stickerText(sticker.Text.value) : STR_EMBED };
}

const labelOf = (content: TracingContent, itemId: string): string => content.items.find(({ id }) => id === itemId)?.label ?? STR_UNKNOWN;

/**
 * The results of a session in a module; none when the module is of another kind than the session.
 * Legacy behavior: a published module without content is a crash, except in Tracing and Word Puzzles
 * (dom.rs:418-434, PB-Q-classroom-20).
 */
export function sessionResults(module: ModuleResponse, session: JigPlaySessionModule): readonly ResultBlock[] {
  const { body } = module.module;
  if ("matching" in body && "Matching" in session) {
    const { pairs } = unwrapSome(body.matching.content).base;
    return session.Matching.rounds.map((round, at) => ({
      round: at + 1,
      items: Object.entries(round).map(([card, { failed_tries }]) => ({ answer: pairAnswer(pairs, Number(card)), figures: [tries(failed_tries)] })),
    }));
  }
  if ("cardQuiz" in body && "CardQuiz" in session) {
    const { pairs } = unwrapSome(body.cardQuiz.content).base;
    return session.CardQuiz.rounds.map(({ card_index, failed_tries }, at) => ({
      round: at + 1,
      items: [{ answer: pairAnswer(pairs, card_index), figures: [tries(failed_tries)] }],
    }));
  }
  if ("dragDrop" in body && "DragDrop" in session) {
    const content = unwrapSome(body.dragDrop.content);
    return Object.entries(session.DragDrop.items).map(([index, { failed_tries }]) => ({
      items: [{ answer: itemAnswer(content, Number(index)), figures: [tries(failed_tries)] }],
    }));
  }
  if ("findAnswer" in body && "FindAnswer" in session) {
    const { questions } = unwrapSome(body.findAnswer.content);
    return session.FindAnswer.items.map(({ failed_tries }, at) => ({
      items: [{ answer: { kind: "text", text: questions[at]?.question_text ?? STR_UNKNOWN }, figures: [tries(failed_tries)] }],
    }));
  }
  if ("tracing" in body && "Tracing" in session) {
    const { content } = body.tracing;
    if (content === null) return [];
    return session.Tracing.items.map((item) => ({
      items: [
        {
          answer: { kind: "label", text: labelOf(content, item.item_id) },
          figures: [best(item.best_score), { label: STR_TRIES, value: String(item.tries) }],
        },
      ],
    }));
  }
  if ("wordPuzzles" in body && "WordPuzzles" in session) {
    const { best_score, best_words_found, words_total, hints_used_on_best } = session.WordPuzzles;
    const figures = [
      best(best_score),
      { label: STR_WORDS, value: `${best_words_found} / ${words_total}` },
      { label: STR_HINTS, value: String(hints_used_on_best) },
    ];
    return [{ items: [{ figures }] }];
  }
  return [];
}
