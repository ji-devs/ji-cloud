// The area of the question that is asked, over a ground that takes the wrong clicks.
//
// Owns: entry/module/legacy/play/src/base/activities/ask_questions/dom.rs. Consumers: ../activities.tsx.
// Cases: ask-questions.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { routedEffect } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import { px } from "../../../../../systems/traces/svg/state";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { HIDDEN_STYLE, HINT_STYLE, HotspotView } from "../common/hotspot/hotspot";
import { clickCorrect, clickGround } from "./actions";
import type { AskQuestions } from "./state";

export function AskQuestionsView(props: { /** Read once. */ readonly state: AskQuestions }): JSX.Element {
  const state = untrack(() => props.state);
  routedEffect(
    () => state.phase.signal(),
    (phase) => {
      if (phase !== "Hint") return;
      const timer = setTimeout(() => state.phase.setNeq("Play"), HINT_TIME_MS);
      return () => clearTimeout(timer);
    },
  );
  // A new object at any change: the area is made anew each time.
  const shown = () => ({ info: resizeInfo(), phase: state.phase.signal(), item: state.item.signal() });
  return (
    <svg class={styles["fullStage"]} data-testid="legacy.askQuestions">
      <rect
        ref={onCapture("click", () => clickGround(state))}
        width={px(resizeInfo().width)}
        height={px(resizeInfo().height)}
        class={styles["transparentClick"]}
      />
      <Show when={shown()} keyed>
        {({ info, phase, item }) => (
          // Legacy behavior: entry/module/legacy/play/src/base/activities/ask_questions/dom.rs:95-102 (PB-Q-legacy-07): the area never gets the look of a found answer.
          <HotspotView
            hotspot={item.hotspot}
            info={info}
            shapeStyle={phase === "Play" ? HIDDEN_STYLE : HINT_STYLE}
            onSelect={phase === "Play" ? () => clickCorrect(state, item) : undefined}
          />
        )}
      </Show>
    </svg>
  );
}
