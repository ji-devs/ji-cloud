// The board of the round that is played.
//
// Owns: entry/module/matching/play/src/base/game/dom.rs.
// Consumers: ../../index.ts, through the card games' shared view. Cases: game.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { getLongestCardTextLength } from "../../../../../../lib/module-body/cards";
import { routedOnCleanup } from "../../../../../../lib/routed";
import { MatchingMain } from "../../../components/matching-main";
import { Bottom, Dragged, Top } from "./card/card";
import type { Current, Game } from "./state";
import styles from "./game.module.css";

export interface GameViewProps {
  readonly game: Game;
}

interface Round {
  readonly current: Current;
  readonly topTextLength: number;
  readonly bottomTextLength: number;
}

export function GameView(props: GameViewProps): JSX.Element {
  const game = untrack(() => props.game);
  routedOnCleanup(() => {
    game.transition.cancel();
    game.audio.set(undefined);
  });
  const round = (): Round | undefined => {
    const current = game.current.signal();
    if (current === undefined) return undefined;
    return {
      current,
      topTextLength: getLongestCardTextLength(current.top.map(({ card }) => card)),
      bottomTextLength: getLongestCardTextLength(current.bottom.map(({ card }) => card)),
    };
  };
  const row = (render: (round: Round) => JSX.Element): JSX.Element => (
    <Show when={round()} keyed>
      {render}
    </Show>
  );
  return (
    <MatchingMain
      host={{ "data-testid": "matching.board" }}
      top={row(({ current, topTextLength, bottomTextLength }) => (
        <For each={current.top}>{(state) => <Top state={state} topTextLength={topTextLength} bottomTextLength={bottomTextLength} />}</For>
      ))}
      bottom={row(({ current, bottomTextLength }) => (
        <For each={current.bottom}>{(state) => <Bottom state={state} textLength={bottomTextLength} />}</For>
      ))}
      drag={row(({ current, bottomTextLength }) => (
        <span class={styles["drag"]} data-testid="matching.drag">
          <Show when={current.drag.signal()} keyed>
            {(state) => <Dragged state={state} textLength={bottomTextLength} />}
          </Show>
        </span>
      ))}
    />
  );
}
