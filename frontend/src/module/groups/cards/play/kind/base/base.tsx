// The view of a card game with one game state: the background, and the game while it is played.
//
// Owns: entry/module/{matching,card-quiz,flashcards}/play/src/base/dom.rs, which are the same.
// Consumers: module/kinds/{matching,card-quiz,flashcards}/play. Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, type Component } from "solid-js";
import type { Background, ThemeId } from "../../../../../../contract/index";
import type { Mutable } from "../../../../../../lib/mutable";
import { SingleBackground } from "../../../../../systems/backgrounds/backgrounds";
import styles from "./base.module.css";

/** Phase of the kinds' base/state.rs. */
export type Phase<Game> = { readonly kind: "Init" } | { readonly kind: "Playing"; readonly game: Game } | { readonly kind: "Ending" };

export interface CardsGameBase<Game> {
  readonly background: Background | null;
  readonly themeId: ThemeId;
  readonly phase: Mutable<Phase<Game>>;
}

export interface CardsGameViewProps<Game> {
  readonly base: CardsGameBase<Game>;
  /** The kind's game (render_game). */
  readonly GameView: Component<{ readonly game: Game }>;
}

export function CardsGameView<Game>(props: CardsGameViewProps<Game>): JSX.Element {
  const playing = (): { readonly game: Game } | undefined => {
    const phase = props.base.phase.signal();
    return phase.kind === "Playing" ? phase : undefined;
  };
  return (
    <span class={styles["contents"]} data-slot="main">
      <SingleBackground background={props.base.background} themeId={props.base.themeId} host={{ "data-testid": "cards.background" }} />
      <Show when={playing()} keyed>
        {({ game }) => <props.GameView game={game} />}
      </Show>
    </span>
  );
}
