// The stage of the Find the Answer editor, under the design grid: the stickers, and over them the areas of the open question.
//
// Owns: entry/module/find-answer/edit/src/base/main/dom.rs.
// Consumers: ../../state.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { unwrapJi } from "../../../../../../lib/crash";
import { routedEffect } from "../../../../../../lib/routed";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { Backgrounds } from "../../../../../systems/backgrounds/backgrounds";
import { EDITOR_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { raiseToTop } from "../../../../../systems/stickers/actions";
import { getAsText, type TextSticker } from "../../../../../systems/stickers/state";
import { Stickers } from "../../../../../systems/stickers/stickers";
import { TracesEdit } from "../../../../../systems/traces/edit/edit";
import { addQuestion, markQuestionSticker } from "../actions";
import type { Base, Phase } from "../state";
import styles from "./main.module.css";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const { questionField, stickers, questions, currentQuestion } = base;
  let marked: TextSticker | null = null;
  routedEffect(
    () => questionField.signal(),
    (field) => {
      const text = "Text" in field ? unwrapJi(getAsText(stickers, field.Text)) : null;
      if (marked !== null && marked !== text) markQuestionSticker(base, marked, false);
      if (text !== null && marked !== text) markQuestionSticker(base, text, true);
      marked = text;
    },
  );
  // The question's sticker stays on top once the author changes the stickers; to open an activity changes nothing.
  let hasOpened = false;
  routedEffect(
    () => ({ last: stickers.list.signal().length - 1, field: questionField.signal() }),
    ({ last, field }) => {
      if (hasOpened && "Text" in field && field.Text < last) raiseToTop(stickers, field.Text);
      hasOpened = true;
    },
  );
  // While there is no question, a click on the question's sticker in the third step makes the first one.
  routedEffect(
    () => ({ selected: stickers.selectedIndex.signal() }),
    ({ selected }) => {
      if (base.step.get() !== "Three" || questions.get().length > 0 || selected === null) return;
      const field = questionField.get();
      if (!("Text" in field) || field.Text !== selected) return;
      markQuestionSticker(base, unwrapJi(getAsText(stickers, selected)), true);
      addQuestion(base, null);
      currentQuestion.set(0);
    },
  );
  const traces = () => {
    const phase: Phase = base.phase.signal();
    return phase.kind === "Trace" && phase.traces;
  };
  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"], "data-testid": "findAnswer.grid" }} />
      <Stickers stickers={stickers} embedTags={EDITOR_EMBED_TAGS} />
      <Show when={traces()} keyed>
        {(state) => <TracesEdit state={state} />}
      </Show>
    </span>
  );
}

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
