// The third step's sidebar: the questions, or the button for the first one; over them the advanced feedback of the open one.
//
// Owns: render of entry/module/find-answer/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: ../sidebar.tsx. Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { unwrapJi } from "../../../../../../../lib/crash";
import { onCapture } from "../../../../../../../lib/listen";
import { textFromValue } from "../../../../../../../lib/module-body/design";
import { createReorder, type Reorder } from "../../../../../../../lib/reorder";
import { emitted, routedEffect, routedMemo, routedOnCleanup, routedOnSettled } from "../../../../../../../lib/routed";
import { ButtonIcon } from "../../../../../../../ui/button-icon/button-icon";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";
import { addSticker } from "../../../../../../systems/stickers/actions";
import { createSticker, getAsText } from "../../../../../../systems/stickers/state";
import { STR_ADD_QUESTION, STR_NO_QUESTIONS, STR_QUESTION_BOX } from "../../../strings";
import { addQuestion, markQuestionSticker, moveQuestionTo } from "../../actions";
import type { Base } from "../../state";
import { AdvancedFeedback } from "./advanced-feedback";
import { ButtonIconLabel } from "./button-icon-label";
import { InvalidTooltip } from "./invalid-tooltip";
import { Question } from "./question";
import { QuestionContainer } from "./question-container";
import { QuestionsEmpty } from "./questions-empty";
import { checkIsValid, createStep3, type Step3State } from "./state";

export function Step3(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const { base } = sidebar;
  const state = createStep3(sidebar);
  // Legacy behavior: step_3/dom.rs:141-152 (PB-Q-find-answer-32): while something is missing, Continue does nothing but say so.
  base.continueNextFn.set(() => !checkIsValid(state));

  const setEditable = (isEditable: boolean): void => {
    const field = base.questionField.get();
    if ("Text" in field) unwrapJi(getAsText(base.stickers, field.Text)).isEditable.setNeq(isEditable);
  };
  routedEffect(
    () => base.questionField.signal(),
    () => setEditable(false),
  );
  routedOnCleanup(() => setEditable(true));

  const reorder = createReorder((from, to) => moveQuestionTo(base, from, to));
  // Every question that is added or deleted makes the whole list anew, so the open question goes back to its first tab
  // (step_3/dom.rs:182-262: child_signal over the length).
  const list = routedMemo(() => ({ length: base.questions.signal().length }), { equals: (a, b) => a.length === b.length });
  const hasQuestions = (): boolean => (emitted(list)?.length ?? 0) > 0;
  const { advancedVisible } = state;
  return (
    <ModuleSidebarBody
      dark={hasQuestions()}
      host={{ "data-slot": "body" }}
      action={
        <Show when={hasQuestions() && !advancedVisible.signal()}>
          <ButtonIconLabel
            icon="circle-+-blue"
            label={STR_ADD_QUESTION}
            host={{ "data-slot": "action", "data-testid": "findAnswer.addQuestion", ref: onCapture("click", () => addNextQuestion(state)) }}
          />
        </Show>
      }
    >
      <Show when={advancedVisible.signal()}>
        <AdvancedFeedback state={state} />
      </Show>
      <Show when={emitted(list)} keyed>
        {({ length }) => (length === 0 ? <NoQuestions state={state} /> : <Questions state={state} reorder={reorder} />)}
      </Show>
    </ModuleSidebarBody>
  );
}

function addNextQuestion(state: Step3State): void {
  if (!checkIsValid(state)) return;
  const { base } = state.sidebar;
  addQuestion(base, null);
  base.currentQuestion.set(base.questions.get().length - 1);
}

interface PartProps {
  /** Read once. */
  readonly state: Step3State;
}

const displayOf = ({ advancedVisible }: Step3State): "none" | undefined => (advancedVisible.signal() ? "none" : undefined);

function NoQuestions(props: PartProps): JSX.Element {
  const state = untrack(() => props.state);
  const { tabKind, base } = state.sidebar;
  let root: HTMLElement | undefined;
  // So that the header shows the tip of the step.
  tabKind.set(undefined);
  const invalid = () => {
    const found = base.isValid.signal();
    return found.kind === "Empty" && found;
  };
  return (
    <QuestionsEmpty host={{ ref: (element) => { root = element; }, style: { display: displayOf(state) } }}>
      <div>
        <ButtonIcon icon="circle-+-blue" host={{ "data-testid": "findAnswer.addFirstQuestion", ref: onCapture("click", () => addFirstQuestion(base)) }} />
      </div>
      <Show when={invalid()} keyed>
        {(_found) => <InvalidTooltip base={base} text={STR_NO_QUESTIONS} target={() => root} />}
      </Show>
    </QuestionsEmpty>
  );
}

/** Without a sticker for the question it also adds one. */
function addFirstQuestion(base: Base): void {
  const { questionField, stickers, currentQuestion } = base;
  if ("Dynamic" in questionField.get()) {
    const sticker = createSticker(stickers, { Text: textFromValue(`{"version":"0.1.0","content":[{"children":[{"text":"${STR_QUESTION_BOX}","element":"P2"}]}]}`) });
    addSticker(stickers, sticker);
    questionField.set({ Text: stickers.list.get().length - 1 });
  }
  const field = questionField.get();
  if ("Text" in field) markQuestionSticker(base, unwrapJi(getAsText(stickers, field.Text)), true);
  addQuestion(base, null);
  currentQuestion.set(0);
}

function Questions(props: PartProps & { readonly reorder: Reorder }): JSX.Element {
  const { state, reorder } = untrack(() => ({ ...props }));
  routedOnSettled(() => reorder.listen());
  return (
    <QuestionContainer host={{ style: { display: displayOf(state) } }}>
      <For each={state.sidebar.base.questions.signal()}>{(question, index) => <Question state={state} question={question} index={index()} reorder={reorder} />}</For>
    </QuestionContainer>
  );
}
