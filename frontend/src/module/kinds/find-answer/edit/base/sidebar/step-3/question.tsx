// One question in the sidebar: its title, its menu, and while it is open its text or its answers.
//
// Owns: render_question, render_tab and render_tab_body of entry/module/find-answer/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: ./step-3.tsx. Cases: question.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import type { Reorder } from "../../../../../../../lib/reorder";
import { emitted, routedEffect, routedMemo, routedOnCleanup, routedOnSettled } from "../../../../../../../lib/routed";
import { limitText } from "../../../../../../../lib/text";
import { ButtonRect } from "../../../../../../../ui/button-rect/button-rect";
import { FaButton } from "../../../../../../../ui/fa-button/fa-button";
import { HebrewButtons } from "../../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { InputWrapper } from "../../../../../../../ui/input-wrapper/input-wrapper";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../../ui/menu-line/menu-line";
import { MenuTabs } from "../../../../../../../ui/menu-tabs/menu-tabs";
import { ModalConfirm } from "../../../../../../../ui/modal-confirm/modal-confirm";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { ReorderGrip } from "../../../../../../../ui/reorder-grip/reorder-grip";
import { createMenuTab } from "../../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../../ui/tabs/tab";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";
import { SidebarEmpty } from "../../../../../../shell/edit/components/sidebar-empty";
import { AudioInput } from "../../../../../../systems/audio-input/audio-input";
import {
  STR_ADVANCED,
  STR_DELETE,
  STR_DELETE_CANCEL,
  STR_DELETE_CONFIRM,
  STR_DELETE_CONTENT,
  STR_DELETE_TITLE,
  STR_LABEL,
  STR_NO_ANSWERS,
  STR_PLACEHOLDER,
  STR_RENAME,
  STR_TRACE_ANSWERS,
} from "../../../strings";
import { deleteQuestion, moveQuestionTo, saveQuestion, toggleQuestion } from "../../actions";
import { createTracePhase, LAYOUT, type Question as QuestionState } from "../../state";
import { InvalidTooltip } from "./invalid-tooltip";
import { QuestionItem } from "./question-item";
import styles from "./question.module.css";
import { createQuestionAudioInput, openQuestion, showQuestionText, titleOf, type OpenQuestion, type QuestionTabKind, type Step3State } from "./state";

const MAX_QUESTION_TITLE_LENGTH = 32;
const TABS: readonly QuestionTabKind[] = ["question", "answer"];

export interface QuestionProps {
  /** This, `question` and `reorder` are read once. */
  readonly state: Step3State;
  readonly question: QuestionState;
  readonly reorder: Reorder;
  /** Its place in the list now. */
  readonly index: number;
}

/**
 * The field gets the focus once it is in the page. The timer starts after all that is made with the field is in the page: the box
 * of a sticker that is new too (the first question adds one) takes the focus with a timer of its own, and the field comes after it
 * (step_3/dom.rs:900-904, components/src/transform/dom.rs:130-135).
 */
function focusLater(element: HTMLElement): void {
  queueMicrotask(() => setTimeout(() => element.focus(), 0));
}

export function Question(props: QuestionProps): JSX.Element {
  const { state, question, reorder } = untrack(() => ({ state: props.state, question: props.question, reorder: props.reorder }));
  const { base } = state.sidebar;
  const { isEditingTitle, confirmDelete } = question;
  let root: HTMLElement | undefined;

  const row = reorder.row(
    () => {
      const index = base.questions.get().indexOf(question);
      return index === -1 ? undefined : index;
    },
    () => !isEditingTitle.get(),
  );
  routedOnSettled(() => (root === undefined ? undefined : row.attach(root)));

  const isCurrent = routedMemo(() => base.currentQuestion.signal() === props.index);
  const isEditing = routedMemo(() => isEditingTitle.signal());
  const toggle = onCapture("click", () => toggleQuestion(base, props.index));

  // Each check that finds this question is a new object, so the tooltip opens and the card scrolls again.
  const invalid = routedMemo(() => {
    const found = base.isValid.signal();
    return found.kind === "Index" && found.index === untrack(() => props.index) ? found : undefined;
  });
  routedEffect(
    () => invalid(),
    (found) => {
      if (found !== undefined) root?.scrollIntoView({ behavior: "smooth" });
    },
  );

  return (
    <QuestionItem
      host={{ ref: (element) => { root = element; } }}
      reorder={<ReorderGrip row={row} slot="reorder" />}
      toggle={
        <FaButton
          icon={emitted(isCurrent) === true ? "fa-thin fa-angle-down" : "fa-thin fa-angle-right"}
          host={{ "data-slot": "toggle", "data-testid": "findAnswer.questionToggle", ref: toggle }}
        />
      }
      title={
        <Show
          when={emitted(isEditing)}
          fallback={
            <span class={styles["title"]} data-slot="title" data-testid="findAnswer.questionTitle" ref={toggle}>
              {titleOf(question.title.signal(), props.index)}
            </span>
          }
        >
          <TitleField state={state} question={question} index={props.index} />
        </Show>
      }
      editBtn={
        <Show when={emitted(isEditing) === false}>
          <ImgUi
            path="core/inputs/pencil-blue-darker.svg"
            host={{ "data-slot": "edit-btn", "data-testid": "findAnswer.questionRename", style: { cursor: "pointer" }, ref: onCapture("click", () => isEditingTitle.set(!isEditingTitle.get())) }}
          />
        </Show>
      }
      menu={<QuestionMenu state={state} question={question} index={props.index} />}
    >
      <Show when={emitted(isCurrent)}>
        <QuestionBody state={state} />
      </Show>
      <Show when={emitted(invalid)} keyed>
        {(_found) => <InvalidTooltip base={base} text={STR_NO_ANSWERS} target={() => root} />}
      </Show>
      <Show when={confirmDelete.signal()}>
        <OverlayHandle>
          <ModalConfirm
            dangerous
            title={STR_DELETE_TITLE}
            content={STR_DELETE_CONTENT}
            cancelText={STR_DELETE_CANCEL}
            confirmText={STR_DELETE_CONFIRM}
            confirmIcon="core/menus/delete-white.svg"
            onCancel={() => confirmDelete.setNeq(false)}
            onConfirm={() => {
              confirmDelete.setNeq(false);
              deleteQuestion(base, props.index);
            }}
          />
        </OverlayHandle>
      </Show>
    </QuestionItem>
  );
}

interface PartProps {
  /** Both read once. */
  readonly state: Step3State;
  readonly question: QuestionState;
  readonly index: number;
}

function TitleField(props: PartProps): JSX.Element {
  const { base } = untrack(() => props.state.sidebar);
  const { title, isEditingTitle } = untrack(() => props.question);
  const listen = (element: HTMLInputElement): void => {
    onCapture("input", () => {
      element.value = limitText(MAX_QUESTION_TITLE_LENGTH, element.value);
    })(element);
    const save = (): void => {
      const value = element.value.trim();
      // Also when the title is the one it had: the field shows it without the spaces around it.
      element.value = value;
      if (value === (title.get() ?? "")) return;
      title.set(value);
      saveQuestion(base, props.index, props.question);
    };
    onCapture("change", save)(element);
    onCapture("blur", () => {
      // WebKit reports no change of a field that was written over with a key.
      save();
      isEditingTitle.setNeq(false);
    })(element);
    focusLater(element);
  };
  return (
    <InputWrapper pad={false} host={{ "data-slot": "title" }}>
      <input value={title.signal() ?? ""} data-testid="findAnswer.questionTitleField" ref={listen} />
    </InputWrapper>
  );
}

function QuestionMenu(props: PartProps): JSX.Element {
  const { base } = untrack(() => props.state.sidebar);
  const { isEditingTitle, confirmDelete } = untrack(() => props.question);
  let menu: MenuKebabHandle | undefined;
  const line = (icon: string, action: () => void) => ({
    "data-testid": "findAnswer.menuLine",
    "data-icon": icon,
    ref: onCapture("click", () => {
      action();
      menu?.setVisible(false);
    }),
  });
  return (
    <MenuKebab handle={(api) => { menu = api; }} testId="findAnswer.questionMenu" host={{ "data-slot": "menu" }}>
      <MenuLine icon="edit" customLabel={STR_RENAME} host={line("edit", () => isEditingTitle.setNeq(true))} />
      <Show when={props.index > 0}>
        <MenuLine icon="move-up" host={line("move-up", () => moveQuestionTo(base, props.index, props.index - 1))} />
      </Show>
      <Show when={props.index < base.questions.signal().length - 1}>
        <MenuLine icon="move-down" host={line("move-down", () => moveQuestionTo(base, props.index, props.index + 1))} />
      </Show>
      <MenuLine icon="delete" customLabel={STR_DELETE} host={line("delete", () => confirmDelete.setNeq(true))} />
    </MenuKebab>
  );
}

interface BodyProps {
  /** Read once. */
  readonly state: Step3State;
}

function QuestionBody(props: BodyProps): JSX.Element {
  const state = untrack(() => props.state);
  const { sidebar, questionTab } = state;
  // The tab is of the open question: a question that closes, also because another one opens, starts again on the first.
  routedOnCleanup(() => {
    sidebar.base.phase.set(LAYOUT);
    sidebar.tabKind.set(undefined);
    questionTab.set(null);
  });
  routedEffect(
    () => ({ tab: questionTab.signal() }),
    ({ tab }) => {
      if (tab === null) questionTab.setNeq("question");
    },
  );
  const tab = routedMemo(() => {
    const kind = questionTab.signal();
    return kind === null ? undefined : { kind };
  });
  return (
    <Show when={emitted(tab)} keyed>
      {({ kind }) => <QuestionTabs state={state} kind={kind} />}
    </Show>
  );
}

function QuestionTabs(props: BodyProps & { readonly kind: QuestionTabKind }): JSX.Element {
  const { state, kind } = untrack(() => ({ ...props }));
  const { sidebar, questionTab, advancedVisible } = state;
  routedOnSettled(() => {
    sidebar.tabKind.setNeq(kind);
    sidebar.base.phase.set(kind === "answer" ? createTracePhase(sidebar.base, "Correct") : LAYOUT);
  });
  return (
    <MenuTabs
      host={{ class: styles["tabs"] }}
      tabs={
        <For each={TABS}>
          {(tabKind) => (
            <Tab
              state={createMenuTab({ kind: tabKind, sizeable: false, enabled: true, active: () => tabKind === kind, onClick: () => questionTab.setNeq(tabKind) })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        // Inherited overflow, or the Hebrew helpers above the text would be cut off.
        <ModuleSidebarBody
          host={{ "data-slot": "body", style: { overflow: "inherit" } }}
          action={
            <Show when={kind === "answer"}>
              <ButtonRect
                color="blue"
                kind="text"
                testId="findAnswer.advancedFeedback"
                host={{ "data-slot": "action", ref: onCapture("click", () => advancedVisible.setNeq(true)) }}
              >
                {STR_ADVANCED}
              </ButtonRect>
            </Show>
          }
        >
          <Show when={kind === "question"} fallback={<SidebarEmpty label={STR_TRACE_ANSWERS} imagePath="module/_common/edit/sidebar/illustration-trace-area.svg" />}>
            <QuestionTab state={state} />
          </Show>
        </ModuleSidebarBody>
      }
    />
  );
}

function QuestionTab(props: BodyProps): JSX.Element {
  const { base } = untrack(() => props.state.sidebar);
  const current = routedMemo(() => openQuestion(base));
  return (
    <div class={styles["questionTab"]}>
      <Show when={emitted(current)} keyed>
        {(open) => <QuestionFields state={props.state} open={open} />}
      </Show>
    </div>
  );
}

function QuestionFields(props: BodyProps & { readonly open: OpenQuestion }): JSX.Element {
  const { state, open } = untrack(() => ({ ...props }));
  const { base } = state.sidebar;
  const { index, question } = open;
  const audioInput = createQuestionAudioInput(base, question.questionAudio, open);
  // The question tab is always the first one, so this is when the sticker gets the text of the question that opens.
  queueMicrotask(() => showQuestionText(base, question.questionText.get() ?? ""));
  const listen = (element: HTMLTextAreaElement): void => {
    onCapture("input", () => showQuestionText(base, element.value))(element);
    onCapture("change", () => {
      const value = element.value.trim();
      question.questionText.set(value);
      // Also when the text is the one it had: the field shows it without the spaces around it.
      element.value = value;
      saveQuestion(base, index, question);
    })(element);
    focusLater(element);
  };
  return (
    <>
      <InputWrapper label={STR_LABEL} hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}>
        <textarea dir="auto" value={question.questionText.signal() ?? ""} placeholder={STR_PLACEHOLDER} rows={3} data-testid="findAnswer.questionText" ref={listen} />
      </InputWrapper>
      <div class={styles["audio"]}>
        <AudioInput state={audioInput} />
      </div>
    </>
  );
}
