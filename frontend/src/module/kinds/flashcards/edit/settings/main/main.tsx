// The main area of Flashcards' settings step: the first pair as the students get it.
//
// Owns: entry/module/flashcards/edit/src/settings/main/dom.rs.
// Consumers: ../../state.ts.
// Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { negateSide } from "../../../../../groups/cards/lookup";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import { FlashcardsMain } from "../../../components/flashcards-main";
import type { Base } from "../state";
import { createMainSettings, preview } from "./state";

export interface MainSettingsProps {
  base: Base;
}

export function MainSettings(props: MainSettingsProps): JSX.Element {
  const state = createMainSettings(untrack(() => props.base));
  const { mode } = state.base;
  // Every change makes new cards.
  const shown = routedMemo(() => preview(state));
  return (
    <FlashcardsMain host={{ "data-slot": "main", "data-testid": "flashcards.preview" }}>
      <Show when={emitted(shown)} keyed>
        {({ displayMode, card, other, side, themeId }) => {
          const common = { themeId, mode, size: "Flashcards" } as const;
          const testId = { "data-testid": "flashcards.card" };
          // As in the game, a click turns a card over; here a second one turns it back.
          const turned = createMutable(false);
          const flipHost = { ...testId, ref: onCapture("click", () => turned.update((isTurned) => !isTurned)) };
          return displayMode === "Single" ? (
            <PlayCard {...common} card={card} backCard={other} side={side} flipped={!turned.signal()} host={flipHost} />
          ) : (
            <>
              <PlayCard {...common} card={card} side={side} flipped host={testId} />
              <PlayCard {...common} card={other} side={negateSide(side)} flipped={turned.signal()} host={flipHost} />
            </>
          );
        }}
      </Show>
    </FlashcardsMain>
  );
}
