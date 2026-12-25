// Every change of the card pairs, the theme and the background, each written to the editor's state and, as one undo
// step, to the history.
//
// Owns: components/src/module/_groups/cards/edit/actions.rs. The order state first, history second is kept: the history
// saves at once.
// Legacy behavior: actions.rs:9-66 (PB-Q-memory-33): the question ids of an Assess & Review activity are not changed with
// the pairs; its Content step is locked, so only an audio change gets here.
// Consumers: groups/cards/edit/{main,sidebar}.
// Cases: state.test.tsx.
import type { Background, CardPair, ThemeId } from "../../../../contract/index";
import { index, panic } from "../../../../lib/crash";
import { cardToRaw, getContent, newImageCard, newTextCard, type CardsBase, type CardsRawData, type Pair } from "./state";

function pairToRaw([left, right]: Pair): CardPair {
  return [cardToRaw(left), cardToRaw(right)];
}

export function clearAll<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  base.selectedPair.set(null);
  base.pairs.set([]);
  base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content !== undefined) content.pairs = [];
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
    const content = getContent(raw);
    if (content !== undefined) content.pairs = pairs.map(pairToRaw);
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

export function addPair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  const pair: Pair = [
    base.mode === "Images" ? newImageCard(null) : newTextCard(""),
    base.mode === "Images" || base.mode === "WordsAndImages" ? newImageCard(null) : newTextCard(""),
  ];
  base.pairs.update((pairs) => [...pairs, pair]);
  base.history.pushModify((raw) => {
    getContent(raw)?.pairs.push(pairToRaw(pair));
  });
}

export function deletePair<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, at: number): void {
  index(base.pairs.get(), at);
  // The selection names its pair by its place.
  base.selectedPair.set(null);
  base.pairs.update((pairs) => pairs.toSpliced(at, 1));
  base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content === undefined) return;
    index(content.pairs, at);
    content.pairs.splice(at, 1);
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
