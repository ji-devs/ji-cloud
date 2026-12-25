// The advanced feedback of the open question: an audio for all correct or all incorrect answers, or for a single area.
//
// Owns: render_advanced_modal and what it draws, of entry/module/find-answer/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: ./step-3.tsx. Cases: advanced-feedback.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { TraceKind } from "../../../../../../../contract/index";
import { unwrapJi } from "../../../../../../../lib/crash";
import { onCapture } from "../../../../../../../lib/listen";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { emitted, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
import { FaButton } from "../../../../../../../ui/fa-button/fa-button";
import { InputSelect } from "../../../../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../../../../ui/input-select-option/input-select-option";
import { MenuTabs } from "../../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab } from "../../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../../ui/tabs/tab";
import { ModuleSidebarAdvancedModal } from "../../../../../../shell/edit/components/module-sidebar-advanced-modal";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";
import { SidebarEmpty } from "../../../../../../shell/edit/components/sidebar-empty";
import { AudioInput } from "../../../../../../systems/audio-input/audio-input";
import { createAudioInput, type AudioInputState } from "../../../../../../systems/audio-input/state";
import { setTraceAudio } from "../../../../../../systems/traces/edit/actions";
import { getTrace, traceAudioSignal, type TracesEditState } from "../../../../../../systems/traces/edit/state";
import { STR_ADVANCED, STR_APPLY_TO, STR_CORRECT, STR_INCORRECT, STR_QUESTION, STR_SELECTED, type FeedbackTexts } from "../../../strings";
import { createTracePhase } from "../../state";
import styles from "./advanced-feedback.module.css";
import { createQuestionAudioInput, openQuestion, titleOf, type OpenQuestion, type Step3State } from "./state";

type AnswerKind = "correct" | "incorrect";
type Selection = "All" | "Selected";

interface Answers {
  readonly traceKind: TraceKind;
  readonly texts: FeedbackTexts;
  /** Shown while no area of the kind is selected. */
  readonly image: string;
}

const TABS: readonly AnswerKind[] = ["correct", "incorrect"];
const ANSWERS: Readonly<Record<AnswerKind, Answers>> = {
  correct: { traceKind: "Correct", texts: STR_CORRECT, image: "module/_common/edit/sidebar/illustration-select-item.svg" },
  incorrect: { traceKind: "Wrong", texts: STR_INCORRECT, image: "module/_common/edit/sidebar/illustration-trace-area.svg" },
};

export function AdvancedFeedback(props: { readonly state: Step3State }): JSX.Element {
  const state = untrack(() => props.state);
  const { base } = state.sidebar;
  const currentTab = createMutable<AnswerKind>("correct");
  // Legacy behavior: step_3/dom.rs:268-280,341-343 (PB-Q-find-answer-29): each click on a tab, also on the open one, starts
  // again with all the answers.
  const shown = routedMemo(() => ({ tab: currentTab.signal(), open: unwrapJi(openQuestion(base)) }));
  // The Answer tab of the question is under it, where the areas that are drawn are correct ones; it is gone too when the step
  // is left, and then nothing is traced.
  routedOnCleanup(() => {
    if (state.questionTab.get() !== null) base.phase.set(createTracePhase(base, "Correct"));
  });
  return (
    <ModuleSidebarAdvancedModal
      tabbed
      header={STR_ADVANCED}
      host={{ "data-testid": "findAnswer.advancedModal" }}
      close={<FaButton icon="fa-light fa-xmark" testId="findAnswer.advancedClose" host={{ "data-slot": "close", ref: onCapture("click", () => state.advancedVisible.setNeq(false)) }} />}
    >
      <div>
        <p class={styles["question"]}>
          <strong>{`${STR_QUESTION}: `}</strong>
          <Show when={emitted(shown)} keyed>
            {({ open }) => <>{titleOf(open.question.title.get(), open.index)}</>}
          </Show>
        </p>
        <MenuTabs
          tabs={
            <For each={TABS}>
              {(kind) => (
                <Tab
                  state={createMenuTab({ kind, sizeable: false, enabled: true, active: () => currentTab.signal() === kind, onClick: () => currentTab.set(kind) })}
                  host={{ "data-slot": "tabs" }}
                />
              )}
            </For>
          }
          body={
            <ModuleSidebarBody host={{ "data-slot": "body" }}>
              <div class={styles["body"]}>
                <Show when={emitted(shown)} keyed>
                  {({ tab, open }) => <Feedback state={state} tab={tab} open={open} />}
                </Show>
              </div>
            </ModuleSidebarBody>
          }
        />
      </div>
    </ModuleSidebarAdvancedModal>
  );
}

interface FeedbackProps {
  /** All read once. */
  readonly state: Step3State;
  readonly tab: AnswerKind;
  readonly open: OpenQuestion;
}

function Feedback(props: FeedbackProps): JSX.Element {
  const { state, tab, open } = untrack(() => ({ ...props }));
  const { base, tabKind } = state.sidebar;
  const answers = ANSWERS[tab];
  const selection = createMutable<Selection>("All");
  tabKind.setNeq(tab);
  const phase = createTracePhase(base, answers.traceKind);
  base.phase.set(phase);
  const { correctAudio, incorrectAudio } = open.question;
  const audioInput = createQuestionAudioInput(base, tab === "correct" ? correctAudio : incorrectAudio, open);
  return (
    <>
      <ApplyTo selection={selection} all={answers.texts.all} />
      <Show when={selection.signal() === "Selected" && phase.kind === "Trace" && phase.traces} keyed fallback={<ForAll texts={answers.texts} audioInput={audioInput} />}>
        {(traces) => <ForSelected answers={answers} traces={traces} />}
      </Show>
    </>
  );
}

function ApplyTo(props: { readonly selection: Mutable<Selection>; readonly all: string }): JSX.Element {
  const selection = untrack(() => props.selection);
  return (
    <div class={styles["applyTo"]}>
      <div class={styles["applyToLabel"]}>{STR_APPLY_TO}</div>
      <InputSelect host={{ class: styles["select"], "data-testid": "findAnswer.applyTo" }} value={selection.signal() === "All" ? props.all : STR_SELECTED}>
        <InputSelectOption selected={selection.signal() === "All"} onSelected={() => selection.setNeq("All")}>
          {props.all}
        </InputSelectOption>
        <InputSelectOption selected={selection.signal() === "Selected"} onSelected={() => selection.setNeq("Selected")}>
          {STR_SELECTED}
        </InputSelectOption>
      </InputSelect>
    </div>
  );
}

function Hint(props: { readonly hint: string; readonly example: string }): JSX.Element {
  return (
    <div class={styles["hint"]} data-testid="findAnswer.feedbackHint">
      {props.hint}
      <span class={styles["example"]}>{` Example: ${props.example}`}</span>
    </div>
  );
}

function ForAll(props: { readonly texts: FeedbackTexts; readonly audioInput: AudioInputState }): JSX.Element {
  return (
    <>
      <Hint hint={props.texts.allHint} example={props.texts.allExample} />
      <AudioInput state={props.audioInput} />
    </>
  );
}

function ForSelected(props: { readonly answers: Answers; readonly traces: TracesEditState }): JSX.Element {
  const { answers, traces } = untrack(() => ({ ...props }));
  const { texts, traceKind, image } = answers;
  // A new input each time an area is selected.
  const input = routedMemo(() => {
    const index = traces.selectedIndex.signal();
    if (index === null || getTrace(traces, index)?.kind !== traceKind) return undefined;
    return createAudioInput({
      extAudio: () => traceAudioSignal(traces, index),
      onAdd: (audio) => setTraceAudio(traces, index, audio),
      onDelete: () => setTraceAudio(traces, index, null),
    });
  });
  return (
    <>
      <Hint hint={texts.selectedHint} example={texts.selectedExample} />
      <Show when={emitted(input)} keyed fallback={<SidebarEmpty label={texts.noSelection} imagePath={image} />}>
        {(audioInput) => <AudioInput state={audioInput} />}
      </Show>
    </>
  );
}
