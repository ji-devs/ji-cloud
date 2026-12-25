// The Listen & Learn player's view: the backgrounds, the stickers and over them the areas.
//
// Owns: entry/module/tapping-board/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { Game } from "../../../../groups/design/play/kind/base/game/game";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../systems/stickers/stickers-raw";
import styles from "./base.module.css";
import { Hints } from "./game/hints/hints";
import { Playing } from "./game/playing/playing";
import { createGame } from "./game/state";
import type { Base } from "./state";

export function TappingBoardView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <StickersRaw stickers={base.stickers} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />
      <Game state={createGame(base)} Hints={Hints} Playing={Playing} />
    </span>
  );
}
