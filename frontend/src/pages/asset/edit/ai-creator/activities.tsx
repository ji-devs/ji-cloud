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
import type { AiCreatorState } from "./state";
import { applyActivities, toggleTile } from "./turns";

const STR_NEW = "NEW";
const STR_CHECK = "✓";
const STR_PICK_ONE = "Pick at least one";
const STR_USE = "Use these ";

// Legacy behavior: "1 activities" (ai_creator/dom.rs:274, PB-Q-ai-creator-13).
function summary(activities: number, questions: number): string {
  return activities === 0 ? STR_PICK_ONE : `${activities} activities · about ${Math.floor(questions / activities)} questions each`;
}

export function Activities(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  // Legacy behavior: the button counts the ticked tiles, the summary also an activity that is ticked without a tile, which is
  // Word Puzzles on release (ai_creator/dom.rs:259-283, elements/src/entry/asset/ai-creator/widgets.ts:620-645,
  // PB-Q-ai-creator-37).
  const tickedTiles = () => offeredActivities().filter((kind) => state.tiles.signal().includes(kind)).length;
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
        <span>{summary(state.tiles.signal().length, state.brief.signal().question_count ?? 0)}</span>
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
