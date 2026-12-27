// Which roots, binyanim and tenses the activity has. Choosing none leaves the usual ones, so there is always a verb to make.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { Tiles, TileSections, type Tile } from "../../../../../groups/wheel/edit/tiles";
import { unusedRoots } from "../../../common/choices";
import { BINYAN_LIST, BINYANIM, TENSE_LIST, TENSES } from "../../../verbs/conjugate";
import { rootDots, ROOTS } from "../../../verbs/roots";
import { setBinyanim, setRoots, setTenses, toggleBinyan, toggleRoot, toggleTense, type Base } from "../state";
import styles from "./verb-parts.module.css";

const STR_ROOTS = "Roots";
const STR_ALL_ROOTS = "All the roots are used. Choose some to practice only those.";
const STR_USE_ALL_ROOTS = "Use all roots";
const STR_BINYANIM = "Binyanim";
const STR_ALL_BINYANIM = "All the binyanim are used. Choose some to practice only those.";
const STR_FIRST_BINYAN = "Each root is asked in its basic binyan. Choose some to ask for others.";
const STR_USE_ALL_BINYANIM = "Use all binyanim";
const STR_USE_FIRST_BINYAN = "Use the basic one";
const STR_TENSES = "Tenses on the star";
const STR_ALL_TENSES = "All six are on it. Choose some to practice only those.";
const STR_EASY_TENSES = "All six are on it, and students are asked for the past, present and future. Choose some to ask only for those.";
const STR_USE_ALL_TENSES = "Use all six";
const STR_USE_EASY_TENSES = "Use the usual ones";
const STR_LEFT_OUT = "Left out, since the binyanim you chose are not used with them:";

const face = (hebrew: string, english: string) => (): JSX.Element => (
  <span class={styles["face"]}>
    <span class={styles["hebrew"]} lang="he">
      {hebrew}
    </span>
    <span class={styles["english"]} dir="ltr">
      {english}
    </span>
  </span>
);
const tile = <T,>(item: T, hebrew: string, english: string): Tile<T> => ({ item, Face: face(hebrew, english), name: `${hebrew} ${english}` });

const ROOT_TILES = ROOTS.map((root) => tile(root.letters, rootDots(root), root.english));
const BINYAN_TILES = BINYAN_LIST.map((binyan) => tile(binyan, BINYANIM[binyan].hebrew, BINYANIM[binyan].english));
const TENSE_TILES = TENSE_LIST.map((tense) => tile(tense, TENSES[tense].hebrew, TENSES[tense].english));

export function VerbParts(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { roots, binyanim, tenses } = base;
  const isGame = base.mode !== "ExploreVerbs";
  const leftOut = (): string | undefined => {
    const unused = unusedRoots({ roots: roots.signal(), binyanim: binyanim.signal() });
    return unused.length === 0 ? undefined : `${STR_LEFT_OUT} ${unused.map(rootDots).join(", ")}.`;
  };
  return (
    <TileSections note={leftOut()}>
      <Tiles title={STR_ROOTS} all={STR_ALL_ROOTS} useAll={STR_USE_ALL_ROOTS} tiles={ROOT_TILES} columns={3} chosen={roots.signal()} onToggle={(root) => toggleRoot(base, root)} onUseAll={() => setRoots(base, [])} />
      <Tiles
        title={STR_BINYANIM}
        all={isGame ? STR_FIRST_BINYAN : STR_ALL_BINYANIM}
        useAll={isGame ? STR_USE_FIRST_BINYAN : STR_USE_ALL_BINYANIM}
        tiles={BINYAN_TILES}
        columns={4}
        chosen={binyanim.signal()}
        onToggle={(binyan) => toggleBinyan(base, binyan)}
        onUseAll={() => setBinyanim(base, [])}
      />
      <Tiles
        title={STR_TENSES}
        all={isGame ? STR_EASY_TENSES : STR_ALL_TENSES}
        useAll={isGame ? STR_USE_EASY_TENSES : STR_USE_ALL_TENSES}
        tiles={TENSE_TILES}
        columns={3}
        chosen={tenses.signal()}
        onToggle={(tense) => toggleTense(base, tense)}
        onUseAll={() => setTenses(base, [])}
      />
    </TileSections>
  );
}
