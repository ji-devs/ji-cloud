// The Word Puzzles player's view: the background and the attempt.
//
// Owns: entry/module/word-puzzles/play/src/base/dom.rs. Stickers stay empty in this module, so none are drawn.
// Consumers: ../index.ts (the kind's View). Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Background } from "../../../../../contract/index";
import { routedEffect } from "../../../../../lib/routed";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { STAGE_BG } from "../../config";
import styles from "./base.module.css";
import { GameView } from "./game/game";
import { canPlay, finish, isPlayable, type Base } from "./state";

/** A removed color is saved as null. */
const isChosen = (background: Background | null): boolean => background !== null && !("Color" in background && background.Color === null);

/** The Blank theme's picture is plain white, on which the white panels would not stand out. */
const hasPicture = ({ backgrounds, themeId }: Base): boolean =>
  themeId !== "Blank" || isChosen(backgrounds.layer_1) || isChosen(backgrounds.layer_2);

export function WordPuzzlesView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  // An incomplete module has nothing to play, so it ends as soon as it could start.
  routedEffect(
    () => ({ phase: base.playPhase.signal() }),
    ({ phase }) => {
      if (!isPlayable(base) && canPlay(base, phase)) finish(base);
    },
  );
  return (
    <span class={styles["contents"]} data-slot="main">
      <Show when={hasPicture(base)} fallback={<div class={styles["stage"]} style={{ background: STAGE_BG }} />}>
        <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      </Show>
      <Show when={base.game.signal()} keyed>
        {(game) => <GameView game={game} />}
      </Show>
    </span>
  );
}
