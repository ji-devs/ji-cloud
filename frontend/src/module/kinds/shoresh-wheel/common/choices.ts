// What a game plays with: the teacher's choices, or the usual ones where nothing was chosen or nothing would be left.
//
// Consumers: ./questions.ts, the games, ../edit. Cases: questions.test.ts.
import type { Binyan, ShoreshWheelContent, Tense } from "../../../../contract/index";
import { binyanimOf } from "../verbs/conjugate";
import { ROOTS, type Root } from "../verbs/roots";

/** What a game reads of an activity's content. */
export interface GameContent extends Pick<ShoreshWheelContent, "mode" | "play_settings"> {
  readonly roots: readonly string[];
  readonly binyanim: readonly Binyan[];
  readonly tenses: readonly Tense[];
}

type Choices = Pick<GameContent, "roots" | "binyanim">;

const orAll = <T>(some: readonly T[], all: readonly T[]): readonly T[] => (some.length === 0 ? all : some);

/** The chosen binyanim that a root is used in; all it is used in when none was chosen. */
export const allowedBinyanim = (root: Root, chosen: readonly Binyan[]): readonly Binyan[] => binyanimOf(root).filter((binyan) => chosen.length === 0 || chosen.includes(binyan));

const chosenRoots = (roots: readonly string[]): readonly Root[] => ROOTS.filter(({ letters }) => roots.includes(letters));

/** The chosen roots that none of the chosen binyanim is used with. */
export const unusedRoots = ({ roots, binyanim }: Choices): readonly Root[] => chosenRoots(roots).filter((root) => allowedBinyanim(root, binyanim).length === 0);

export function playableRoots({ roots, binyanim }: Choices): readonly Root[] {
  const chosen = orAll(chosenRoots(roots), ROOTS);
  return orAll(chosen.filter((root) => allowedBinyanim(root, binyanim).length > 0), chosen);
}

/** Never empty. */
export const playableBinyanim = (root: Root, chosen: readonly Binyan[]): readonly Binyan[] => orAll(allowedBinyanim(root, chosen), binyanimOf(root));
