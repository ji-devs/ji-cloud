// The details of one played activity, as the table shows them when a session is open
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/modules/*.rs and dom.rs render_session).
//
// Consumers: session-details. Cases: results.test.ts.
// "Tries" is one more than the failed tries: something answered correctly at once took one. Tracing counts how often an
// item was finished instead, and says so.
import {
  extractWysiwygText,
  type Body,
  type CardContent,
  type CardPair,
  type DragDropContent,
  type Image,
  type JigPlaySessionDigSiteFind,
  type JigPlaySessionModule,
  type ModuleResponse,
  type TracingContent,
} from "../../../contract/index";
import { rethrowIfCrash } from "../../../lib/crash";

const STR_TRIES = "Tries ";
const STR_TIMES_FINISHED = "Times finished ";
const STR_BEST = "Best ";
const STR_WORDS = "Words ";
const STR_HINTS = "Hints ";
const STR_POINTS = "Points ";
const STR_MISTAKES = "Mistakes ";
const STR_COLLECTED = "Collected";
const STR_NOT_COLLECTED = "Dug up, not collected";
const STR_NOT_FOUND = "Not found";
const STR_HEARD = "Heard the recording ";
const STR_YES = "Yes";
const STR_NO = "No";
const STR_EMPTY_SQUARES = "Empty squares dug ";
const STR_SKIPPED = "Skipped: it couldn't be checked";
const STR_NEVER_FINISHED = "—";
const STR_UNKNOWN = "?";
const STR_EMBED = "Embed";

export type Answer =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "label"; readonly text: string }
  /** Hebrew, and what it means under it. */
  | { readonly kind: "lines"; readonly lines: readonly string[] }
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "image"; readonly image: Image }
  /** A card without an image. */
  | { readonly kind: "empty" };

export interface Figure {
  readonly label: string;
  readonly value: string;
}

export interface ResultItem {
  /** Absent for what is about the whole activity: all of Word Puzzles, and the squares of a Dig Site. */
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

/** A text whose saved form cannot be read is as unknown as a sticker that is gone. */
function stickerText(value: string): string {
  try {
    return extractWysiwygText(value);
  } catch (error) {
    rethrowIfCrash(error);
    return STR_UNKNOWN;
  }
}

function itemAnswer(content: DragDropContent | undefined, index: number): Answer {
  const sticker = content?.items[index]?.sticker;
  if (sticker === undefined) return UNKNOWN;
  if ("Sprite" in sticker) return { kind: "image", image: sticker.Sprite.image };
  return { kind: "text", text: "Text" in sticker ? stickerText(sticker.Text.value) : STR_EMBED };
}

const labelOf = (content: TracingContent | undefined, itemId: string): string => content?.items.find(({ id }) => id === itemId)?.label ?? STR_UNKNOWN;

/** An artifact that was not dug up has no recording to hear yet. */
function findItem({ name, uncovered, collected, heard_to_end }: JigPlaySessionDigSiteFind): ResultItem {
  const figures: Figure[] = [{ label: "", value: collected ? STR_COLLECTED : uncovered ? STR_NOT_COLLECTED : STR_NOT_FOUND }];
  if (uncovered && heard_to_end !== null) figures.push({ label: STR_HEARD, value: heard_to_end ? STR_YES : STR_NO });
  return { answer: { kind: "label", text: name }, figures };
}

/**
 * The results of a session in a module; none when the module is of another kind than the session. What is only in the
 * activity itself, such as its cards, is "?" when it could not be loaded or has no content.
 */
export function sessionResults(module: ModuleResponse | undefined, session: JigPlaySessionModule): readonly ResultBlock[] {
  const body: Body | object = module?.module.body ?? {};
  const isOther = (kind: string): boolean => module !== undefined && !(kind in body);
  if ("Matching" in session) {
    if (isOther("matching")) return [];
    const pairs = "matching" in body ? body.matching.content?.base.pairs : undefined;
    return session.Matching.rounds.map((round, at) => ({
      round: at + 1,
      items: Object.entries(round).map(([card, { failed_tries }]) => ({ answer: pairAnswer(pairs ?? [], Number(card)), figures: [tries(failed_tries)] })),
    }));
  }
  if ("CardQuiz" in session) {
    if (isOther("cardQuiz")) return [];
    const pairs = "cardQuiz" in body ? body.cardQuiz.content?.base.pairs : undefined;
    return session.CardQuiz.rounds.map(({ card_index, failed_tries }, at) => ({
      round: at + 1,
      items: [{ answer: pairAnswer(pairs ?? [], card_index), figures: [tries(failed_tries)] }],
    }));
  }
  if ("DragDrop" in session) {
    if (isOther("dragDrop")) return [];
    const content = "dragDrop" in body ? (body.dragDrop.content ?? undefined) : undefined;
    return Object.entries(session.DragDrop.items).map(([index, { failed_tries }]) => ({
      items: [{ answer: itemAnswer(content, Number(index)), figures: [tries(failed_tries)] }],
    }));
  }
  if ("FindAnswer" in session) {
    if (isOther("findAnswer")) return [];
    const questions = "findAnswer" in body ? body.findAnswer.content?.questions : undefined;
    return session.FindAnswer.items.map(({ failed_tries }, at) => ({
      items: [{ answer: { kind: "text", text: questions?.[at]?.question_text ?? STR_UNKNOWN }, figures: [tries(failed_tries)] }],
    }));
  }
  if ("Tracing" in session) {
    if (isOther("tracing")) return [];
    const content = "tracing" in body ? (body.tracing.content ?? undefined) : undefined;
    return session.Tracing.items.map((item) => ({
      items: [
        {
          answer: { kind: "label", text: labelOf(content, item.item_id) },
          figures: [best(item.best_score), { label: STR_TIMES_FINISHED, value: String(item.tries) }],
        },
      ],
    }));
  }
  if ("Wheel" in session) {
    if (isOther("alefBetWheel") && isOther("shoreshWheel")) return [];
    return session.Wheel.items.map(({ label, points, max_points, mistakes }) => ({
      items: [
        {
          answer: { kind: "lines", lines: label.split(" · ") },
          figures: [{ label: STR_POINTS, value: `${points} / ${max_points}` }, ...(mistakes === 0 ? [] : [{ label: STR_MISTAKES, value: String(mistakes) }])],
        },
      ],
    }));
  }
  if ("DigSite" in session) {
    if (isOther("digSite")) return [];
    const { finds, empty_squares } = session.DigSite;
    return [...finds.map(findItem), { figures: [{ label: STR_EMPTY_SQUARES, value: String(empty_squares) }] }].map((item) => ({ items: [item] }));
  }
  if ("SayIt" in session) {
    if (isOther("sayIt")) return [];
    return session.SayIt.items.map((item) => ({
      items: [
        {
          answer: { kind: "label", text: item.text },
          figures: item.skipped ? [{ label: "", value: STR_SKIPPED }] : [best(item.best_score), { label: STR_TRIES, value: String(item.tries) }],
        },
      ],
    }));
  }
  if (isOther("wordPuzzles")) return [];
  const { best_score, best_words_found, words_total, hints_used_on_best } = session.WordPuzzles;
  const figures = [
    best(best_score),
    { label: STR_WORDS, value: `${best_words_found} / ${words_total}` },
    { label: STR_HINTS, value: String(hints_used_on_best) },
  ];
  return [{ items: [{ figures }] }];
}
