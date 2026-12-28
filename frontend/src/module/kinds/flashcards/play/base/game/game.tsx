// The pair of a Flashcards game on the page, and the next button.
//
// Owns: entry/module/flashcards/play/src/base/game/dom.rs. Every pair has new cards; the stage and the button stay.
// Consumers: ../base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Audio } from "../../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../../lib/audio";
import { onCapture } from "../../../../../../lib/listen";
import { routedEffect, routedOnCleanup } from "../../../../../../lib/routed";
import { ButtonIcon } from "../../../../../../ui/button-icon/button-icon";
import { negateSide } from "../../../../../groups/cards/lookup";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import { FlashcardsMain } from "../../../components/flashcards-main";
import { flip, next } from "./actions";
import { isBehindInstructions } from "../../../../../shell/play/entry/state";
import type { Current, Game } from "./state";

export interface GameViewProps {
  readonly game: Game;
}

export function GameView(props: GameViewProps): JSX.Element {
  const game = untrack(() => props.game);
  const { base, current } = game;
  routedOnCleanup(() => {
    game.animation.cancel();
    game.audio.set(undefined);
  });
  // The face-up card's audio, for every new pair and whenever the play phase is set, also to the same value.
  // Only while playing, and not over the sound of a card that is turned already.
  routedEffect(
    (): { readonly audio: Audio | null } => {
      const { card } = current.signal();
      return { audio: base.playPhase.signal() === "Playing" ? card.audio : null };
    },
    ({ audio }) => {
      if (game.gate.get() !== "Waiting") return;
      game.audio.set(audio === null ? undefined : audioMixer.play(audioPathLib(audio), false));
    },
  );
  return (
    <FlashcardsMain
      host={{ "data-slot": "main", "data-testid": "flashcards.game" }}
      next={<ButtonIcon icon="white-circle-blue-arrow" host={{ "data-slot": "next", "data-testid": "flashcards.next", ref: onCapture("click", () => { if (!isBehindInstructions(base)) next(game); }) }} />}
    >
      <Show when={current.signal()} keyed>
        {(pair) => <Cards game={game} pair={pair} />}
      </Show>
    </FlashcardsMain>
  );
}

function Cards(props: { readonly game: Game; readonly pair: Current }): JSX.Element {
  const { game, pair } = untrack(() => ({ game: props.game, pair: props.pair }));
  const { base, gate } = game;
  const { card, other, side } = pair;
  const common = { themeId: base.themeId, mode: base.mode, size: "Flashcards" } as const;
  /** Reactive: the card is turned while the gate is "Flipping" (flip_controller). */
  const turned = (): boolean => gate.signal() === "Flipping";
  // A listener belongs to one element, so each card that turns makes its own.
  const flipHost = () => ({ "data-testid": "flashcards.card", ref: onCapture("click", () => flip(game)) });
  return base.settings.display_mode === "Single" ? (
    <PlayCard {...common} card={card} backCard={other} side={side} flipped={!turned()} host={flipHost()} />
  ) : (
    <>
      <PlayCard {...common} card={card} side={side} flipped host={{ "data-testid": "flashcards.card" }} />
      <PlayCard {...common} card={other} side={negateSide(side)} flipped={turned()} host={flipHost()} />
    </>
  );
}
