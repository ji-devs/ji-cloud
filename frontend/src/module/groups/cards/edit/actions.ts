// Every change of the card pairs, the theme and the background, each written to the editor's state and, as one undo
// step, to the history.
//
// Owns: components/src/module/_groups/cards/edit/actions.rs. The order state first, history second is kept: the history
// saves at once.
// Question ids go with the pairs of an Assess & Review activity, whose Content step is locked. An activity that has some
// without being one loses them with the first change of its list, as they would name the wrong pairs.
// Consumers: groups/cards/edit/{main,sidebar}.
// Cases: state.test.tsx.
import type { Background, CardPair, ThemeId } from "../../../../contract/index";
import { index, panic } from "../../../../lib/crash";
import { cardToRaw, getContent, newImageCard, newTextCard, type CardsBase, type CardsRawData, type Pair } from "./state";

function pairToRaw([left, right]: Pair): CardPair {
  return [cardToRaw(left), cardToRaw(right)];
}

/** Saves a changed list of pairs. */
function setPairs(raw: CardsRawData, pairs: readonly Pair[]): void {
  const content = getContent(raw);
  if (content === undefined) return;
  content.pairs = pairs.map(pairToRaw);
  delete content.question_ids;
}

export function clearAll<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  base.selectedPair.set(null);
  base.pairs.set([]);
  base.history.pushModify((raw) => {
    setPairs(raw, []);
  });
}

export function replaceSingleList<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, list: readonly string[]): void {
  switch (base.mode) {
    case "Duplicate":
    case "Lettering":
      return replacePairs(base, list.map((word) => [newTextCard(word), newTextCard(word)]));
    case "WordsAndImages":
      return replacePairs(base, list.map((word) => [newTextCard(word), newImageCard(null)]));
    default:
      return panic("not implemented: can't replace single list in this mode!");
  }
}

export function replaceDualList<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, list: readonly (readonly [string, string])[]): void {
  replacePairs(base, list.map(([left, right]) => [newTextCard(left), newTextCard(right)]));
}

function replacePairs<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, pairs: readonly Pair[]): void {
  base.selectedPair.set(null);
  base.pairs.set(pairs);
  base.history.pushModify((raw) => {
    setPairs(raw, pairs);
  });
}

/** Replaces the pair at `at` with what `change` makes of it. Its row on the page is built again. */
export function replacePair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, at: number, change: (pair: Pair) => Pair): void {
  const changed = change(index(base.pairs.get(), at));
  // A new array even when `change` gave the old one back: removing and inserting it built the row again.
  const pair: Pair = [changed[0], changed[1]];
  base.pairs.update((pairs) => pairs.with(at, pair));
  base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content === undefined) return;
    index(content.pairs, at);
    content.pairs = content.pairs.with(at, pairToRaw(pair));
  });
}

function emptyPair<RawData extends CardsRawData, Extra>({ mode }: CardsBase<RawData, Extra>): Pair {
  return [
    mode === "Images" ? newImageCard(null) : newTextCard(""),
    mode === "Images" || mode === "WordsAndImages" ? newImageCard(null) : newTextCard(""),
  ];
}

export function addPair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  base.pairs.update((pairs) => [...pairs, emptyPair(base)]);
  base.history.pushModify((raw) => {
    setPairs(raw, base.pairs.get());
  });
}

/** The pair a new activity has from the start: no undo step. */
export function startWithPair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  base.pairs.set([emptyPair(base)]);
  base.history.saveCurrentModify((raw) => {
    setPairs(raw, base.pairs.get());
  });
}

export function deletePair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, at: number): void {
  index(base.pairs.get(), at);
  // The selection names its pair by its place.
  base.selectedPair.set(null);
  base.pairs.update((pairs) => pairs.toSpliced(at, 1));
  base.history.pushModify((raw) => {
    setPairs(raw, base.pairs.get());
  });
}

export function setTheme<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, theme: ThemeId): void {
  base.themeId.setNeq(theme);
  base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content !== undefined) content.theme = theme;
  });
}

export function setBackground<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, background: Background | null): void {
  base.background.set(background);
  base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content !== undefined) content.background = background;
  });
}
