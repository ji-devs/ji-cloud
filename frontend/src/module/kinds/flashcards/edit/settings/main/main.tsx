// The main area of Flashcards' settings step: the first pair as the students get it.
//
// Owns: entry/module/flashcards/edit/src/settings/main/dom.rs.
// Legacy behavior: settings/main/dom.rs:41-57 (PB-Q-flashcards-26, PB-Q-flashcards-27): a card turns over under the pointer,
// which the player's does not, and side by side both cards have the style of the same side.
// Consumers: ../../state.ts.
// Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { emitted, routedMemo } from "../../../../../../lib/routed";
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
          const common = { themeId, mode, side, size: "Flashcards", host: { "data-testid": "flashcards.card" } } as const;
          return displayMode === "Single" ? (
            <PlayCard {...common} card={card} backCard={other} flipOnHover flipped />
          ) : (
            <>
              <PlayCard {...common} card={card} flipped />
              <PlayCard {...common} card={other} flipOnHover />
            </>
          );
        }}
      </Show>
    </FlashcardsMain>
  );
}
