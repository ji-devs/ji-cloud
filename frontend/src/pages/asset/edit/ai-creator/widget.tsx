// What stands under a message of the AI, and what its choices do (render_widget,
// frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:179-382). Consumer: chat-entry.tsx.
// Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { Activities } from "./activities";
import { parseU8 } from "./brief";
import { startBuild } from "./build";
import { Chips, type Chip } from "./chips";
import { makeWheelJig } from "./new-jig";
import { Plan } from "./plan";
import { finishSources, pickDocument } from "./sources";
import { pushAi, type AiCreatorState, type SourceProblem, type Widget as WidgetOf } from "./state";
import { Suggestions } from "./suggestions";
import { addAnotherFile, allowGeneralKnowledge, changeSplit, pickAge, pickType, retry, send, setCount } from "./turns";
import { TypeCards } from "./type-cards";
import { Upload } from "./upload";

const STR_OTHER_NUMBER = "Other number";
const STR_BUILD = "Write the questions";
const STR_CHANGE_SPLIT = "Change the split";
const STR_GENERAL_KNOWLEDGE = "Let AI add more from general knowledge";
const STR_ANOTHER_FILE = "Add another file";
const STR_TRY_AGAIN = "Try again";
const STR_UPLOAD_ANOTHER = "Upload another file";
const STR_UPLOAD_COPY = "Upload another copy";
const STR_PASTE_LINK = "Paste a link";
const STR_ANOTHER_LINK = "Try another link";
const STR_WRITE_ALL = "Write it all for me";

const COUNTS = [20, 30, 50] as const;
const DEFAULT_COUNT = 20;
const OTHER_COUNT = 30;

const PROBLEM_CHIPS: Readonly<Record<SourceProblem, readonly string[]>> = {
  TooLarge: [STR_UPLOAD_ANOTHER, STR_PASTE_LINK, STR_WRITE_ALL],
  Unreadable: [STR_UPLOAD_COPY, STR_WRITE_ALL],
  UnreadableLink: [STR_ANOTHER_LINK, STR_WRITE_ALL],
  Unsupported: [STR_UPLOAD_ANOTHER, STR_PASTE_LINK],
};

export interface WidgetProps {
  /** Both read once. */
  readonly state: AiCreatorState;
  readonly widget: WidgetOf;
}

/** A widget with chips reads the brief when it is drawn. */
export function Widget(props: WidgetProps): JSX.Element {
  const { state, widget } = props;
  return (
    <Switch fallback={<WidgetChips state={state} widget={widget} />}>
      <Match when={widget.kind === "TypeCards"}>
        <TypeCards onPickType={() => pickType(state)} onPickWheel={(jig) => void makeWheelJig(state, jig)} />
      </Match>
      <Match when={widget.kind === "Suggestions"}>
        <Suggestions state={state} />
      </Match>
      <Match when={widget.kind === "AgeChips"}>
        <AgeChips state={state} />
      </Match>
      <Match when={widget.kind === "Upload"}>
        <Upload state={state} />
      </Match>
      <Match when={widget.kind === "Activities"}>
        <Activities state={state} />
      </Match>
      <Match when={widget.kind === "Plan"}>
        {widget.kind === "Plan" ? <Plan brief={widget.brief} theme={widget.theme} /> : undefined}
      </Match>
    </Switch>
  );
}

function AgeChips(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  const pick = (index: number, label: string): void => {
    const age = state.ages.get()[index];
    if (age !== undefined) pickAge(state, age.id, label);
  };
  return <Chips chips={state.ages.signal().map(({ name }) => ({ label: name }))} onPick={pick} />;
}

interface ChipSet {
  readonly chips: readonly Chip[];
  readonly pick: (index: number, label: string) => void;
}

function chipSet(state: AiCreatorState, widget: WidgetOf): ChipSet {
  switch (widget.kind) {
    case "CountChips": {
      const selected = state.brief.get().question_count;
      return {
        chips: [...COUNTS.map((count) => ({ label: String(count), selected: selected === count })), { label: STR_OTHER_NUMBER, number: true }],
        pick: (_index, label) => {
          const count = parseU8(label);
          if (count !== undefined) setCount(state, count);
        },
      };
    }
    case "ReadyChips": {
      const other = (state.brief.get().question_count ?? DEFAULT_COUNT) === DEFAULT_COUNT ? OTHER_COUNT : DEFAULT_COUNT;
      return {
        chips: [{ label: STR_BUILD, recommended: true }, { label: STR_CHANGE_SPLIT }, { label: `Make it ${other} questions` }],
        pick: (index) => {
          if (index === 0) void startBuild(state);
          else if (index === 1) changeSplit(state);
          else setCount(state, other);
        },
      };
    }
    case "ShortLesson": {
      const { recommended } = widget;
      return {
        chips: [{ label: `Make ${recommended} (recommended)`, recommended: true }, { label: STR_GENERAL_KNOWLEDGE }, { label: STR_ANOTHER_FILE }],
        pick: (index) => {
          if (index === 0) setCount(state, recommended);
          else if (index === 1) allowGeneralKnowledge(state);
          else addAnotherFile(state);
        },
      };
    }
    case "SourceProblem":
      return { chips: PROBLEM_CHIPS[widget.problem].map((label, at) => ({ label, recommended: at === 0 })), pick: (_index, label) => solveProblem(state, label) };
    case "ModelChips":
      return { chips: widget.labels.map((label) => ({ label })), pick: (_index, label) => send(state, label, { typed: true, show: true }) };
    case "Retry":
      return { chips: [{ label: STR_TRY_AGAIN, recommended: true }], pick: () => retry(state) };
    default:
      return { chips: [], pick: () => undefined };
  }
}

function solveProblem(state: AiCreatorState, label: string): void {
  if (label === STR_UPLOAD_ANOTHER || label === STR_UPLOAD_COPY) pickDocument(state);
  else if (label === STR_WRITE_ALL) finishSources(state, STR_WRITE_ALL, false);
  else pushAi(state, "", { kind: "Upload" });
}

function WidgetChips(props: WidgetProps): JSX.Element {
  const { state, widget } = props;
  const { chips, pick } = chipSet(state, widget);
  return (
    <>
      <Chips chips={chips} onPick={pick} onPickNumber={(value) => setCount(state, value)} />
      <Show when={widget.kind === "ModelChips" ? widget.step : undefined} keyed>
        {(step) => <Widget state={state} widget={step} />}
      </Show>
    </>
  );
}
