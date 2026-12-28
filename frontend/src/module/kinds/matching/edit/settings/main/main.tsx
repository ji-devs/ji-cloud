// The settings step's preview of a Matching round.
//
// Owns: entry/module/matching/edit/src/settings/main/dom.rs.
// Consumers: ../../state.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { getLongestCardTextLength } from "../../../../../../lib/module-body/cards";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import { EmptyCard } from "../../../../../groups/cards/play/card/empty";
import { MatchingColumn } from "../../../components/matching-column";
import { MatchingMain } from "../../../components/matching-main";
import type { Base } from "../state";
import { choices, createMainSettingsState, type Choice } from "./state";

export interface MainSettingsProps {
  base: Base;
}

export function MainSettings(props: MainSettingsProps): JSX.Element {
  const state = createMainSettingsState(props.base);
  const { base } = state;
  // One text size for a row, from its longest text.
  const row = (name: "top" | "bottom"): (Choice & { readonly textLength: number })[] => {
    const cards = choices(state, name);
    const textLength = getLongestCardTextLength(cards.map(({ card }) => card));
    return cards.map((choice) => ({ ...choice, textLength }));
  };
  const card = (choice: Choice & { readonly textLength: number }, testId: string): JSX.Element => (
    <PlayCard
      card={choice.card}
      themeId={base.themeId.signal()}
      mode={base.mode}
      side={choice.side}
      size="Matching"
      cardTextLen={choice.textLength}
      flipped
      host={{ "data-testid": testId }}
    />
  );
  return (
    <MatchingMain
      host={{ "data-testid": "matching.board" }}
      top={
        <For each={row("top")}>
          {(choice) => (
            <MatchingColumn host={{ "data-testid": "matching.column" }}>
              {card(choice, "matching.card")}
              <EmptyCard kind="question" themeId={base.themeId.signal()} size="Matching" host={{ "data-testid": "matching.empty" }} />
            </MatchingColumn>
          )}
        </For>
      }
      bottom={<For each={row("bottom")}>{(choice) => card(choice, "matching.bottomCard")}</For>}
    />
  );
}
