// Talk or Type: fields on the stage in which the answers are typed.
//
// Owns: entry/module/legacy/play/src/base/activities/talk_type/state.rs.
// answer_kind and input_language are read and count for nothing, so every answer is typed.
// Consumers: talk-type.tsx, actions.ts, ../state.ts (checkTalkType). Cases: talk-type.test.tsx.
import type { TalkType as RawTalkType, TalkTypeItem as RawTalkTypeItem } from "../../../../../../contract/index";
import { expectJi } from "../../../../../../lib/crash";
import type { Bounds } from "../../../../../../lib/math/bounds";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { random } from "../../../../../../lib/random";
import { calcBounds } from "../../../../../systems/traces/utils";
import type { Base } from "../../state";
import { start } from "./actions";

export type TalkTypePhase = "Input" | "Wrong" | "Correct";

export interface TalkType {
  readonly base: Base;
  readonly raw: RawTalkType;
  readonly items: readonly TalkTypeItem[];
}

export interface TalkTypeItem {
  readonly base: Base;
  readonly raw: RawTalkTypeItem;
  /** Fractions of the stage, before the area's matrix. */
  readonly bounds: Bounds;
  readonly value: Mutable<string>;
  readonly hint: HintLetters;
  /** set, and not setNeq, for "Wrong": each wrong answer shows its hint anew. */
  readonly phase: Mutable<TalkTypePhase>;
}

/** The letters of the first answer; each wrong answer shows one more. */
export interface HintLetters {
  readonly letters: { readonly letter: string; isRevealed: boolean }[];
  /** The letters still hidden, in the order they show, the next one last. */
  readonly hidden: number[];
}

const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function createHintLetters(texts: readonly string[] | undefined): HintLetters {
  const first = texts?.find((text) => text !== "") ?? "";
  const letters = [...GRAPHEMES.segment(first)].map(({ segment }) => ({ letter: segment, isRevealed: false }));
  return { letters, hidden: random.shuffle(letters.map((_, at) => at)) };
}

export function hintText({ letters }: HintLetters): string {
  return letters.map(({ letter, isRevealed }) => (isRevealed ? letter : "_")).join("");
}

/** The box of the field before its matrix moves it; an area without a box is a crash. */
function itemBounds({ hotspot }: RawTalkTypeItem): Bounds {
  return expectJi(calcBounds(hotspot.shape, null), "could not calc bounds");
}

export function createTalkType(base: Base, raw: RawTalkType): TalkType {
  const state: TalkType = {
    base,
    raw,
    items: raw.items.map((item) => ({
      base,
      raw: item,
      bounds: itemBounds(item),
      value: createMutable(""),
      hint: createHintLetters(item.texts),
      phase: createMutable<TalkTypePhase>("Input"),
    })),
  };
  base.startListeners.push(() => start(state));
  return state;
}

/** What makes the activity a crash while the slide is made. */
export function checkTalkType(raw: RawTalkType): void {
  raw.items.forEach(itemBounds);
}
