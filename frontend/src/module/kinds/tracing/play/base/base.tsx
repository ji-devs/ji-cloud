// The tracing player's view: the backgrounds, the stickers and over them the item being traced.
//
// Owns: entry/module/tracing/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { routedEffect } from "../../../../../lib/routed";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../systems/stickers/stickers-raw";
import styles from "./base.module.css";
import { GameView } from "./game/game";
import { canPlay, finish, type Base } from "./state";

export function TracingView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  // An activity without a valid item has nothing to play: it ends.
  routedEffect(
    () => ({ phase: base.playPhase.signal() }),
    ({ phase }) => {
      if (base.items.length === 0 && canPlay(base, phase)) finish(base);
    },
  );
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <StickersRaw stickers={base.stickers} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />
      <Show when={base.game.signal()} keyed>
        {(game) => <GameView game={game} />}
      </Show>
    </span>
  );
}
