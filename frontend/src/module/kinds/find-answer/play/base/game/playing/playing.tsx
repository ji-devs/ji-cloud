// The question: its areas, invisible until they are tapped, what the tapped one says, and the highlight of the answers.
//
// Owns: entry/module/find-answer/play/src/base/game/playing/dom.rs.
// Consumers: ../game.tsx. Cases: playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { isDynamicQuestionField } from "../../../../../../../lib/module-body/find-answer";
import { onCapture } from "../../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { TraceBubble } from "../../../../../../systems/traces/bubble/bubble";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { createHints, playSelectionAudio, select, selectNothing, skipLabel, startQuestion } from "./actions";
import styles from "./playing.module.css";
import { QuestionBanner } from "./question-banner";
import { shownBubble, type PlayState } from "./state";

const SHAPE_TAGS: ReadonlySet<string> = new Set(["path", "ellipse", "rect"]);

const NO_ANSWER = '[data-testid="findAnswer.questionBanner"], [data-component="OverlayTooltipBubble"]';

/** Whether a click was on the board, and not on an area, the shade of the highlight, the question or a label. */
function isBesideAreas(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return target !== null;
  return !SHAPE_TAGS.has(target.tagName.toLowerCase()) && target.closest(NO_ANSWER) === null;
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
        if (ended.get()) skipLabel(state);
        else if (isBesideAreas(target)) selectNothing(state);
      })}
    >
      <Show when={emitted(isPlaying) === true && question.question_text !== "" && isDynamicQuestionField(questionField)}>
        <QuestionBanner>{question.question_text}</QuestionBanner>
      </Show>
      <Show when={showHint.signal()}>{answers()}</Show>
      <TracesShow state={shown} />
      <OverlayContainer>
        <For each={state.traces}>
          {(trace) => (
            <Show when={shownBubble(trace)} keyed>
              {(bubble) => <TraceBubble state={bubble} />}
            </Show>
          )}
        </For>
      </OverlayContainer>
    </span>
  );
}
