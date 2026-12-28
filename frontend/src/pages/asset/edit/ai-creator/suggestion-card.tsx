// A holiday or a parsha to make a JIG on (elements/src/entry/asset/ai-creator/widgets.ts:147-215).
// Consumer: suggestions.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../ui/host";
import card from "./card.module.css";
import styles from "./suggestion-card.module.css";

export interface SuggestionCardProps {
  readonly icon: string;
  readonly kicker: string;
  readonly name: string;
  readonly sub: string;
  readonly button: string;
  /** The recommended one: a red button. */
  readonly primary?: boolean;
  readonly onPick: () => void;
}

export function SuggestionCard(props: SuggestionCardProps): JSX.Element {
  const root = hostAttrs("AiCreatorSuggestionCard", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div data-testid="aiBoundary.suggestion" class={[card["card"], styles["card"]]}>
        <div class={styles["icon"]}>{props.icon}</div>
        <div>
          <div class={card["kicker"]}>{props.kicker}</div>
          <div class={styles["name"]} dir="auto">
            {props.name}
          </div>
          <div class={styles["sub"]}>{props.sub}</div>
        </div>
        <button
          data-testid="aiBoundary.suggestionPick"
          type="button"
          class={[card["pill"], props.primary === true ? card["red"] : undefined]}
          onClick={() => props.onPick()}
        >
          {props.button}
        </button>
      </div>
    </span>
  );
}
