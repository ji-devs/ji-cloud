// The Drag & Drop player's view: the backgrounds and the game.
//
// Owns: entry/module/drag-drop/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: game/playing/playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { Game } from "../../../../groups/design/play/kind/base/game/game";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import styles from "./base.module.css";
import { Hints } from "./game/hints/hints";
import { Playing } from "./game/playing/playing";
import { createGame } from "./game/state";
import type { Base } from "./state";

export function DragDropView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <Game state={createGame(base)} Hints={Hints} Playing={Playing} />
    </span>
  );
}
