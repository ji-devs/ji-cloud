// The area of the question that is asked, over a ground that takes the wrong clicks.
//
// Owns: entry/module/legacy/play/src/base/activities/ask_questions/dom.rs. Consumers: ../activities.tsx.
// Cases: ask-questions.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { routedEffect } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import { px, type ShapeStyle } from "../../../../../systems/traces/svg/state";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { FOUND_STYLE, HIDDEN_STYLE, HINT_STYLE, HotspotView } from "../common/hotspot/hotspot";
import { clickCorrect, clickGround } from "./actions";
import type { AskQuestions, QuestionItem } from "./state";

/** The place that the hint shows can be clicked. */
const SHOWN_HINT_STYLE: ShapeStyle = { ...HINT_STYLE, interactive: true };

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
  const styleNow = (): ShapeStyle => ({ Play: HIDDEN_STYLE, Hint: SHOWN_HINT_STYLE, WaitingNext: FOUND_STYLE })[state.phase.signal()];
  const select = (item: QuestionItem): void => {
    if (state.phase.get() !== "WaitingNext") clickCorrect(state, item);
  };
  return (
    <svg class={styles["fullStage"]} data-testid="legacy.askQuestions">
      <rect
        ref={onCapture("click", () => clickGround(state))}
        width={px(resizeInfo().width)}
        height={px(resizeInfo().height)}
        class={styles["transparentClick"]}
      />
      <Show when={state.item.signal()} keyed>
        {(item) => <HotspotView hotspot={item.hotspot} info={resizeInfo()} shapeStyle={styleNow()} onSelect={() => select(item)} />}
      </Show>
    </svg>
  );
}
