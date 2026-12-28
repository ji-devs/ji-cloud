// The round of a Card Quiz game on the page: the target and the choices.
//
// Owns: entry/module/card-quiz/play/src/base/game/dom.rs. Every round has new cards; the stage around them stays.
// Consumers: ../base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { getLongestCardTextLength } from "../../../../../../lib/module-body/cards";
import { routedOnCleanup } from "../../../../../../lib/routed";
import { negateSide } from "../../../../../groups/cards/lookup";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import { CardQuizMain } from "../../../components/card-quiz-main";
import { evaluate } from "./actions";
import type { CardId, Game, Round } from "./state";

export interface GameViewProps {
  readonly game: Game;
}

export function GameView(props: GameViewProps): JSX.Element {
  const game = untrack(() => props.game);
  routedOnCleanup(() => {
    game.transition.cancel();
    game.audio.set(undefined);
  });
  return (
    <CardQuizMain
      host={{ "data-slot": "main", "data-testid": "cardQuiz.game" }}
      target={
        <Show when={game.current.signal()} keyed>
          {(round) => (
            <PlayCard
              card={round.target.card}
              themeId={game.base.themeId}
              mode={game.base.mode}
              side={round.side}
              size="QuizTarget"
              flipped
              playAudioOnClick={game.audio}
              host={{ "data-slot": "target", "data-testid": "cardQuiz.target" }}
            />
          )}
        </Show>
      }
      options={
        <Show when={game.current.signal()} keyed>
          {(round) => <Options game={game} round={round} />}
        </Show>
      }
    />
  );
}

interface OptionsProps extends GameViewProps {
  readonly round: Round;
}

function Options(props: OptionsProps): JSX.Element {
  const { game, round } = untrack(() => ({ game: props.game, round: props.round }));
  const textLength = getLongestCardTextLength(round.others.map(({ card }) => card));
  return (
    <For each={round.others}>
      {(option) => (
        <PlayCard
          card={option.card}
          themeId={game.base.themeId}
          mode={game.base.mode}
          side={negateSide(round.side)}
          size="QuizOption"
          cardTextLen={textLength}
          flipped={isFaceUp(round, option)}
          effect={isRightAnswer(round, option) ? "positive" : round.wrong.signal().includes(option.pairId) ? "negative" : null}
          host={{
            "data-slot": "options",
            "data-testid": "cardQuiz.option",
            ref: onCapture("click", () => evaluate(game, option.pairId, round)),
          }}
        />
      )}
    </For>
  );
}

/** Reactive: the round is answered with this choice. */
function isRightAnswer(round: Round, { pairId }: CardId): boolean {
  const phase = round.phase.signal();
  return typeof phase === "object" && "correct" in phase && phase.correct === pairId;
}

/** Reactive: a wrong answer turns its card over for the rest of the round, the right one turns over all the others. */
export function isFaceUp(round: Round, option: CardId): boolean {
  const phase = round.phase.signal();
  if (round.turned.signal().includes(option.pairId)) return false;
  return typeof phase === "object" && "correct" in phase ? isRightAnswer(round, option) : true;
}
