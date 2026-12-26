// The settings step's sidebar: the kind's settings, the instructions and the feedback.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_3/dom.rs.
// Consumers: ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { MenuTabs } from "../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab } from "../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../ui/tabs/tab";
import { AssessReviewBankPanel } from "../../../../../shell/edit/components/assess-review-bank-panel";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { takeKeptTab } from "../../../../../shell/edit/kept-tab";
import { InstructionsEditor } from "../../../../../systems/instructions/editor/editor";
import { openQuestionBank, questionTexts, setContinueNext, type CardsRawData } from "../../state";
import { createTab, nextKind, type Step3State, type Step3Tab } from "./state";

/** How many questions the bank panel names. */
const PREVIEW_COUNT = 5;

/** What the bank panel says (elements/src/module/_common/edit/widgets/assess-review/bank-panel.ts). */
function cardsText(perPlay: number, count: number): string {
  return `This activity doesn't keep its own questions. Each play, ${perPlay} of the ${count} land here at random, so step 1 · Content is locked. To add, fix or remove a question, edit the bank — every activity updates.`;
}

export interface Step3Props<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: Step3State<RawData, Extra>;
}

export function Step3<RawData extends CardsRawData, Extra>(props: Step3Props<RawData, Extra>): JSX.Element {
  const { state } = props;
  const { base, hasFeedback, tabKind } = state.sidebar;

  base.canContinue.setNeq(true);
  setContinueNext(base, () => {
    const kind = nextKind(state);
    if (kind === undefined) return false;
    state.tab.set(createTab(base, kind));
    return true;
  });
  const kinds = hasFeedback ? (["play-settings", "instructions", "feedback"] as const) : (["play-settings", "instructions"] as const);
  const kept = takeKeptTab(kinds);
  if (kept !== undefined && kept !== state.tab.get().kind) state.tab.set(createTab(base, kept));
  const openKind = routedMemo(() => state.tab.signal().kind);
  routedEffect(
    () => openKind(),
    (kind) => tabKind.set(kind),
  );

  return (
    <MenuTabs
      tabs={
        <For each={kinds}>
          {(kind) => (
            <Tab
              state={createMenuTab({
                kind,
                sizeable: true,
                enabled: true,
                active: () => emitted(openKind) === kind,
                onClick: () => state.tab.set(createTab(base, kind)),
              })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        // Inherited overflow, or the Hebrew helpers above the text would be cut off.
        <ModuleSidebarBody host={{ "data-slot": "body", style: { overflow: "inherit" } }}>
          <Show when={state.tab.signal()} keyed>
            {(tab) => <TabBody state={state} tab={tab} />}
          </Show>
        </ModuleSidebarBody>
      }
    />
  );
}

function TabBody<RawData extends CardsRawData, Extra>(props: Step3Props<RawData, Extra> & { tab: Step3Tab }): JSX.Element {
  const { tab } = props;
  const { base, SidebarSettings, scored } = props.state.sidebar;
  if (tab.kind !== "play-settings") return <InstructionsEditor state={tab.editor} />;
  return (
    <>
      <Show when={base.assessReview}>
        <BankPanel base={base} scored={scored} />
      </Show>
      <SidebarSettings base={base} />
    </>
  );
}

/** Assess & Review JIGs: says that the questions come from the JIG's bank. */
function BankPanel<RawData extends CardsRawData, Extra>(props: Pick<Step3State<RawData, Extra>["sidebar"], "base" | "scored">): JSX.Element {
  const { base } = props;
  const questions = questionTexts(base.pairs.get());
  return (
    <AssessReviewBankPanel
      text={cardsText}
      questionCount={questions.length}
      preview={questions.slice(0, PREVIEW_COUNT)}
      scored={props.scored}
      perPlay={base.perPlay.signal()}
      onEditBank={openQuestionBank}
    />
  );
}
