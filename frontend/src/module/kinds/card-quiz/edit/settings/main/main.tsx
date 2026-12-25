// The main area of Card Quiz's settings step: a round as the students get it.
//
// Owns: entry/module/card-quiz/edit/src/settings/main/dom.rs.
// Consumers: ../../state.ts.
// Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { getLongestCardTextLength } from "../../../../../../lib/module-body/cards";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import type { RoundsExtra } from "../../../../../groups/cards/edit/kind/settings/state";
import type { CardsBase } from "../../../../../groups/cards/edit/state";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import type { RawData } from "../../../body";
import { CardQuizMain } from "../../../components/card-quiz-main";
import { choiceCards, createMainSettings, targetCard } from "./state";

export interface MainSettingsProps {
  base: CardsBase<RawData, RoundsExtra>;
}

export function MainSettings(props: MainSettingsProps): JSX.Element {
  const { base } = props;
  const state = createMainSettings(base);
  const target = routedMemo(() => targetCard(state));
  const choices = routedMemo(() => {
    const cards = choiceCards(state);
    return { cards, textLength: getLongestCardTextLength(cards.map(({ card }) => card)) };
  });
  return (
    <CardQuizMain
      host={{ "data-slot": "main", "data-testid": "cardQuiz.preview" }}
      target={
        <Show when={emitted(target)} keyed>
          {({ card, side }) => (
            <PlayCard card={card} themeId={base.themeId.signal()} mode={base.mode} side={side} size="QuizTarget" flipped host={{ "data-slot": "target", "data-testid": "cardQuiz.target" }} />
          )}
        </Show>
      }
      options={
        <Show when={emitted(choices)} keyed>
          {({ cards, textLength }) => (
            <For each={cards}>
              {({ card, side }) => (
                <PlayCard
                  card={card}
                  themeId={base.themeId.signal()}
                  mode={base.mode}
                  side={side}
                  size="QuizOption"
                  cardTextLen={textLength}
                  flipped
                  host={{ "data-slot": "options", "data-testid": "cardQuiz.option" }}
                />
              )}
            </For>
          )}
        </Show>
      }
    />
  );
}
