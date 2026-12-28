// The four activities made of pairs of cards, as rows with two boxes
// (frontend/apps/crates/entry/kids/src/kidzone/studio/cards/mod.rs).
//
// Consumers: editor.ts, actions.ts, the cards' views. Cases: cards.test.tsx.
import {
  bodyByKindToBody,
  bodyToBodyByKind,
  type Body,
  type BodyByKind,
  type CardPair,
  type CardsBaseContent,
  type CardsCard,
  type CardsMode,
  type Image,
  type ModuleKind,
  type ThemeId,
} from "../../../../contract/index";
import { DEFAULT_THEME_ID, type BodyExt } from "../../../../lib/module-body/body";
import { cardQuizBodyExt } from "../../../../lib/module-body/card-quiz";
import { CARDS_MODES } from "../../../../lib/module-body/cards";
import { flashcardsBodyExt } from "../../../../lib/module-body/flashcards";
import { matchingBodyExt } from "../../../../lib/module-body/matching";
import { memoryBodyExt } from "../../../../lib/module-body/memory";
import { trimText } from "../../../../lib/module-body/word-puzzles/domain";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { EditorBase } from "../editor-base";
import { createVoice, type Voice } from "../voice/state";

const STR_NEED = "Fill every box to go on. You need at least 2 rows.";

/** The same number as the server needs before a JIG can be shown to a teacher (cards/mod.rs:23) */
export const MIN_ROWS = 2;
export const MAX_ROWS = 8;

/** What the two boxes of every row hold. An activity can't mix them. */
export type Sides = "WordPicture" | "Words" | "Pictures";
export type Side = 0 | 1;

export function isPicture(sides: Sides, side: Side): boolean {
  return sides === "Pictures" || (sides === "WordPicture" && side === 1);
}

/** For any two texts it is Riddles. The other text modes only differ in what the full studio suggests. */
const MODE_OF_SIDES: Readonly<Record<Sides, CardsMode>> = { WordPicture: "WordsAndImages", Words: "Riddles", Pictures: "Images" };

/**
 * Keeps both a word and a picture for each box, so that nothing is lost when a student tries another kind of card.
 */
export interface Row {
  readonly words: readonly [Mutable<string>, Mutable<string>];
  readonly pictures: readonly [Mutable<Image | null>, Mutable<Image | null>];
  /** What's heard when the card is played. Every card can do without. */
  readonly voices: readonly [Voice, Voice];
}

export interface CardsEditor extends EditorBase {
  readonly type: "Cards";
  readonly sides: Mutable<Sides>;
  readonly rows: Mutable<readonly Row[]>;
  /** How many rows were added, to move to a new one */
  readonly added: Mutable<number>;
}

export function emptyRow(): Row {
  return {
    words: [createMutable(""), createMutable("")],
    pictures: [createMutable<Image | null>(null), createMutable<Image | null>(null)],
    voices: [createVoice(null, { optional: true }), createVoice(null, { optional: true })],
  };
}

function readRow(pair: CardPair): Row {
  const row = emptyRow();
  const read = (side: Side): void => {
    const { audio, card_content: content } = pair[side];
    row.voices[side].audio.set(audio);
    if ("Text" in content) row.words[side].set(content.Text);
    else row.pictures[side].set(content.Image);
  };
  read(0);
  read(1);
  return row;
}

/** A tracked read. */
function isBoxFull(row: Row, side: Side, sides: Sides): boolean {
  const hasWord = trimText(row.words[side].signal()) !== "";
  const hasPicture = row.pictures[side].signal() !== null;
  return isPicture(sides, side) ? hasPicture : hasWord;
}

function card(row: Row, side: Side, sides: Sides): CardsCard {
  return {
    audio: row.voices[side].audio.get(),
    card_content: isPicture(sides, side) ? { Image: row.pictures[side].get() } : { Text: trimText(row.words[side].get()) },
  };
}

export type CardActivity = "Flashcards" | "Matching" | "Memory" | "CardQuiz";

export function isCardActivity(kind: ModuleKind): kind is CardActivity {
  return kind === "Flashcards" || kind === "Matching" || kind === "Memory" || kind === "CardQuiz";
}

type CardsBody = Extract<BodyByKind, { kind: CardActivity }>;

function isCardsBody(body: BodyByKind): body is CardsBody {
  return isCardActivity(body.kind);
}

function newBody(kind: CardActivity, mode: CardsMode, theme: ThemeId): Body {
  const make = <RawData, Step>(ext: BodyExt<RawData, CardsMode, Step>): Body => ext.asBody(ext.newWithModeAndTheme(mode, theme));
  switch (kind) {
    case "Flashcards":
      return make(flashcardsBodyExt);
    case "Matching":
      return make(matchingBodyExt);
    case "Memory":
      return make(memoryBodyExt);
    case "CardQuiz":
      return make(cardQuizBodyExt);
  }
}

function writeCards(kind: ModuleKind, saved: Body | null, write: (base: CardsBaseContent) => void): Body | undefined {
  if (saved === null && !isCardActivity(kind)) return undefined;
  const body = saved === null && isCardActivity(kind) ? newBody(kind, CARDS_MODES.default, "Jigzi") : structuredClone(saved);
  if (body === null) return undefined;
  const value = bodyToBodyByKind(body);
  if (!isCardsBody(value)) return undefined;
  if (value.data.content !== null) {
    write(value.data.content.base);
    return bodyByKindToBody(value);
  }
  return writeCards(value.kind, newBody(value.kind, CARDS_MODES.default, DEFAULT_THEME_ID), write);
}

function withRows(firstSides: Sides, firstRows: readonly Row[]): CardsEditor {
  const missing = Array.from({ length: Math.max(MIN_ROWS - firstRows.length, 0) }, emptyRow);
  const sides = createMutable(firstSides);
  const rows = createMutable<readonly Row[]>([...firstRows, ...missing]);
  return {
    type: "Cards",
    sides,
    rows,
    added: createMutable(0),
    /** Every box in at least two rows has something in it. */
    isReady: () => {
      const now = sides.signal();
      const list = rows.signal();
      return list.length >= MIN_ROWS && list.every((row) => isBoxFull(row, 0, now) && isBoxFull(row, 1, now));
    },
    need: () => STR_NEED,
    write: (kind, saved) => {
      const now = sides.get();
      return writeCards(kind, saved, (base) => {
        base.mode = MODE_OF_SIDES[now];
        base.pairs = rows.get().map((row): CardPair => [card(row, 0, now), card(row, 1, now)]);
      });
    },
  };
}

export function newCards(): CardsEditor {
  return withRows("WordPicture", []);
}

export function openCards(body: BodyByKind): CardsEditor | undefined {
  if (!isCardsBody(body) || body.data.content === null) return undefined;
  const { mode, pairs } = body.data.content.base;
  const sides = mode === "WordsAndImages" ? "WordPicture" : mode === "Images" ? "Pictures" : "Words";
  return withRows(sides, pairs.map(readRow));
}
