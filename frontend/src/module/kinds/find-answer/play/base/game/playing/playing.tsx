// The question: its areas, invisible until they are tapped, what the tapped one says, and the highlight of the answers.
//
// Owns: entry/module/find-answer/play/src/base/game/playing/dom.rs.
// Consumers: ../game.tsx. Cases: playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { isDynamicQuestionField } from "../../../../../../../lib/module-body/find-answer";
import { onCapture } from "../../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../../lib/stage";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { TraceBubble } from "../../../../../../systems/traces/bubble/bubble";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { createHints, playSelectionAudio, select, selectNothing, startQuestion } from "./actions";
import styles from "./playing.module.css";
import { QuestionBanner } from "./question-banner";
import { shownBubble, type PlayState } from "./state";

const SHAPE_TAGS: ReadonlySet<string> = new Set(["path", "ellipse", "rect"]);

/**
 * Whether a click was on an area or on the shade of the highlight.
 * Legacy behavior: playing/dom.rs:170-192 (PB-Q-find-answer-06): it goes by the name of the element, so a click on the banner or on
 * a bubble is a wrong try. The arrow of a bubble is a path too; it was in a shadow root, where this could not see it.
 */
function isOnArea(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return target === null;
  return SHAPE_TAGS.has(target.tagName.toLowerCase()) && target.closest('[data-component="OverlayTooltipBubble"]') === null;
}

export function Playing(props: { readonly state: PlayState }): JSX.Element {
  const state = untrack(() => props.state);
  const { question, ended, showHint, incorrectChoiceCount, selectionAudio } = state;
  const { playPhase, questionField } = state.game.base;

  const hints = createHints(state);
  routedEffect(
    () => ({ count: incorrectChoiceCount.signal() }),
    () => hints.check(),
  );
  routedOnCleanup(() => hints.stop());
  routedEffect(
    () => ({ audio: selectionAudio.signal() }),
    () => playSelectionAudio(state),
  );
  const isPlaying = routedMemo(() => playPhase.signal() === "Playing");
  routedEffect(
    () => isPlaying(),
    (playing) => {
      if (playing) startQuestion(state);
    },
  );

  const areas = state.traces.map(({ inner }) => inner);
  const shown = createTracesShowState(areas, { kind: "hiddenSolidMap", lookup: state.selectedSet }, (index) => {
    if (!ended.get()) select(state, index);
  });
  const answers = (): JSX.Element => (
    <TracesShow
      state={createTracesShowState(
        areas.filter(({ kind }) => kind === "Correct"),
        { kind: "cutout" },
      )}
    />
  );
  return (
    <span
      class={styles["playing"]}
      data-testid="findAnswer.playing"
      ref={onCapture("click", ({ target }) => {
        if (!ended.get() && !isOnArea(target)) selectNothing(state);
      })}
    >
      <Show when={emitted(isPlaying) === true && question.question_text !== "" && isDynamicQuestionField(questionField)}>
        <QuestionBanner>{question.question_text}</QuestionBanner>
      </Show>
      <Show when={showHint.signal()}>{answers()}</Show>
      <TracesShow state={shown} />
      <OverlayContainer>
        {/* Legacy behavior: playing/dom.rs:194-217 (PB-Q-tapping-board-03): a resize makes the bubble that shows anew, so its
            audio plays again. */}
        <Show when={resizeInfo()} keyed>
          {(_info) => (
            <For each={state.traces}>
              {(trace) => (
                <Show when={shownBubble(trace)} keyed>
                  {(bubble) => <TraceBubble state={bubble} />}
                </Show>
              )}
            </For>
          )}
        </Show>
      </OverlayContainer>
    </span>
  );
}
