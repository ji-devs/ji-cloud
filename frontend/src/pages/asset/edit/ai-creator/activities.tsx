// The activities to tick (elements/src/entry/asset/ai-creator/widgets.ts:530-656 and frontend/apps/crates/entry/asset/edit/
// src/ai_creator/dom.rs:255-285). Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs } from "../../../../ui/host";
import { activityLabel } from "../edit/assess-review/requests";
import styles from "./activities.module.css";
import { activityIcon } from "./activity-icon";
import { offeredActivities } from "./brief";
import card from "./card.module.css";
import { plural } from "./lines";
import type { AiCreatorState } from "./state";
import { applyActivities, toggleTile } from "./turns";

const STR_NEW = "NEW";
const STR_CHECK = "✓";
const STR_PICK_ONE = "Pick at least one";
const STR_USE = "Use these ";

function summary(activities: number, questions: number): string {
  if (activities === 0) return STR_PICK_ONE;
  return `${plural(activities, "activity", "activities")} · about ${plural(Math.floor(questions / activities), "question", "questions")} each`;
}

export function Activities(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  const tickedTiles = () => state.tiles.signal().length;
  const root = hostAttrs("AiCreatorActivities", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["tiles"]}>
        <For each={offeredActivities()}>
          {(kind) => {
            const isTicked = () => state.tiles.signal().includes(kind);
            return (
              <button
                data-testid="aiBoundary.activity"
                type="button"
                class={[styles["tile"], isTicked() ? styles["checked"] : undefined]}
                aria-pressed={isTicked() ? "true" : "false"}
                onClick={() => toggleTile(state, kind)}
              >
                <Show when={kind === "WordPuzzles"}>
                  <span class={styles["new"]}>{STR_NEW}</span>
                </Show>
                <span class={styles["check"]}>{isTicked() ? STR_CHECK : ""}</span>
                <img data-shadow class={styles["icon"]} src={activityIcon(kind)} alt="" />
                {activityLabel(kind)}
              </button>
            );
          }}
        </For>
      </div>
      <footer class={styles["footer"]}>
        <span>{summary(tickedTiles(), state.brief.signal().question_count ?? 0)}</span>
        <button
          data-testid="aiBoundary.useActivities"
          type="button"
          class={[card["pill"], card["navy"]]}
          disabled={tickedTiles() === 0}
          onClick={() => applyActivities(state)}
        >
          {STR_USE}
          {tickedTiles()}
        </button>
      </footer>
    </span>
  );
}
