// The plan of the JIG: the questions, the activities they go into and the theme
// (elements/src/entry/asset/ai-creator/widgets.ts:664-762 and frontend/apps/crates/entry/asset/edit/src/ai_creator/
// dom.rs:287-311). Consumer: widget.tsx. Cases: chat-view.test.tsx.
//
// Legacy behavior: "1 activities" and "1 questions" (widgets.ts:738, PB-Q-ai-creator-13).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { buildPerPlay } from "../../../../lib/assess-review";
import { mediaUi } from "../../../../lib/path";
import { themeIdStr, themeLabel } from "../../../../lib/themes";
import { hostAttrs } from "../../../../ui/host";
import { activityLabel } from "../edit/assess-review/requests";
import { activityIcon } from "./activity-icon";
import { topicText } from "./brief";
import card from "./card.module.css";
import styles from "./plan.module.css";
import type { AiCreatorState } from "./state";

const STR_FROM_LESSON = "from your lesson";
const STR_BY_AI = "written by AI";
const STR_RESHUFFLED = "⤨ Every time a student plays, the questions are reshuffled into different activities.";
const STR_LOOK = "Look:";
const STR_CHANGE_LATER = ". You can change it after it's built.";

function lookOf(theme: string): string {
  return ` “${theme}”, a Jigzi theme I'll use for `;
}

/** It shows the brief as it is when it is drawn (widget.tsx draws it again with every message of the AI). */
export function Plan(props: { readonly state: AiCreatorState }): JSX.Element {
  const brief = props.state.brief.get();
  const theme = props.state.themePreview.get();
  const count = brief.question_count ?? 0;
  const { activities } = brief;
  const source = brief.source_ids.length > 0 ? STR_FROM_LESSON : STR_BY_AI;
  const root = hostAttrs("AiCreatorPlan", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div data-testid="aiBoundary.plan" class={[card["card"], styles["card"]]}>
        <div class={styles["count"]}>
          <span class={styles["number"]}>{`${count} questions`}</span>
          <span>{`→ ${source}, shared out across ${activities.length} activities`}</span>
        </div>
        <div class={styles["activities"]}>
          <For each={activities}>
            {(kind) => (
              <div class={styles["activity"]}>
                <img data-shadow class={styles["icon"]} src={activityIcon(kind)} alt="" />
                <span>{activityLabel(kind)}</span>
                <span class={styles["perPlay"]}>{`~${buildPerPlay(kind, count, activities.length, count)}`}</span>
              </div>
            )}
          </For>
        </div>
        <div class={styles["note"]}>{STR_RESHUFFLED}</div>
        <Show when={theme}>
          {(id) => (
            <div class={styles["look"]}>
              <img data-shadow class={styles["picture"]} src={mediaUi(`theme/${themeIdStr(id())}/bg.jpg`)} alt="" />
              <div>
                <strong>{STR_LOOK}</strong>
                {lookOf(themeLabel(id()))}
                <span dir="auto">{topicText(brief)}</span>
                {STR_CHANGE_LATER}
              </div>
            </div>
          )}
        </Show>
      </div>
    </span>
  );
}
