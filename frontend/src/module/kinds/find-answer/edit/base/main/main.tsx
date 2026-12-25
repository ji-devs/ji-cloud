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
import { getAsText } from "../../../../../systems/stickers/state";
import { Stickers } from "../../../../../systems/stickers/stickers";
import { getTextValue } from "../../../../../systems/stickers/text/state";
import { TracesEdit } from "../../../../../systems/traces/edit/edit";
import { addQuestion } from "../actions";
import type { Base, Phase } from "../state";
import styles from "./main.module.css";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const { questionField, stickers, questions, currentQuestion } = base;
  // Legacy behavior: edit/src/base/main/dom.rs:27-34 (PB-Q-find-answer-13): a sticker that is no longer the question's keeps its
  // mark, and still cannot be deleted.
  routedEffect(
    () => questionField.signal(),
    (field) => {
      if (!("Text" in field)) return;
      const text = unwrapJi(getAsText(stickers, field.Text));
      text.canDelete.setNeq(false);
      text.highlight.setNeq(true);
    },
  );
  // Legacy behavior: edit/src/base/main/dom.rs:35-51 (PB-Q-find-answer-14): while there is no question, a text that is selected in
  // the third step becomes the first one.
  routedEffect(
    () => ({ selected: stickers.selectedIndex.signal() }),
    ({ selected }) => {
      if (base.step.get() !== "Three" || questions.get().length > 0 || selected === null) return;
      const text = getAsText(stickers, selected);
      if (text === null) return;
      addQuestion(base, getTextValue(text));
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
