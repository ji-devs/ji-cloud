// Spin & explore verbs: the student picks a root and a binyan, and turns the wheel to see every form. No score and no end.
//
// Consumers: ./explore.tsx, ../game. Cases: explore.test.tsx.
import type { Binyan } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import type { Random } from "../../../../lib/random";
import { playableBinyanim, playableRoots, type GameContent } from "../common/choices";
import type { GameEnv } from "../common/env";
import { BINYAN_LIST } from "../verbs/conjugate";
import type { Root } from "../verbs/roots";
import { createVerbWheel, spinToAny, type VerbWheel } from "../wheel/state";

export interface Explore {
  readonly wheel: VerbWheel;
  readonly roots: readonly Root[];
  /** The ones to choose from; a root is not used in all of them. */
  readonly binyanim: readonly Binyan[];
  readonly binyanimFor: (root: Root) => readonly Binyan[];
  readonly random: Random;
  readonly isLive: () => boolean;
}

export function createExplore(content: GameContent, { random, isLive, start }: GameEnv): Explore {
  const roots = playableRoots(content);
  const binyanimFor = (root: Root): readonly Binyan[] => playableBinyanim(root, content.binyanim);
  const root = unwrapJi(roots[0]);
  const wheel = createVerbWheel({ tenses: content.tenses, source: { root, binyan: unwrapJi(binyanimFor(root)[0]) }, showEnglish: content.play_settings.show_english, start });
  const shown = new Set(roots.flatMap(binyanimFor));
  return { wheel, roots, binyanim: BINYAN_LIST.filter((binyan) => content.binyanim.length === 0 || shown.has(binyan)), binyanimFor, random, isLive };
}

/** Keeps the binyan where the root is used in it. */
export function chooseRoot({ wheel, binyanimFor }: Explore, root: Root): void {
  const allowed = binyanimFor(root);
  const { binyan } = wheel.source.get();
  wheel.source.set({ root, binyan: allowed.includes(binyan) ? binyan : unwrapJi(allowed[0]) });
}

export function chooseBinyan({ wheel }: Explore, binyan: Binyan): void {
  wheel.source.set({ ...wheel.source.get(), binyan });
}

/** Another root too, when there are more. */
export function spin(explore: Explore): void {
  const { wheel, roots, random } = explore;
  if (wheel.turning.isSpinning.get()) return;
  const others = roots.filter((root) => root !== wheel.source.get().root);
  const root = random.choose(others);
  if (root !== undefined) chooseRoot(explore, root);
  spinToAny(wheel, random);
}
