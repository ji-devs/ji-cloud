// The AI Creator's panel: what each stage shows (render, frontend/apps/crates/entry/asset/edit/src/edit/ai_panel.rs:198-266).
// Consumers: ../edit-main.tsx, start-page.tsx. Cases: ai-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { routedEffect, routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import type { BuildingState } from "../../ai-creator/building";
import { BuildingView } from "../../ai-creator/building-view";
import { ChatView } from "../../ai-creator/chat-view";
import type { AiCreatorState } from "../../ai-creator/state";
import { goToRouteJig } from "../actions";
import { QuestionBankPage } from "../assess-review/question-bank-page";
import { PanelFrame } from "./panel-frame";
import { ReadyCard } from "./ready-card";
import { closePanel, finishPanel, loadPanel, onBuildStarted, onBuildStarting, openMadeJig, previewJig, reviewQuestions, startAgain, type AiPanelState, type Stage } from "./state";

const STR_LOADING = "Loading";

export interface AiPanelProps {
  /** Read once. */
  readonly state: AiPanelState;
}

export function AiPanel(props: AiPanelProps): JSX.Element {
  const { state } = props;
  routedOnSettled(() => void loadPanel(state));
  routedOnCleanup(() => {
    state.isGone = true;
  });
  return (
    <Show when={state.stage.signal()} keyed>
      {(stage) => <PanelStage state={state} stage={stage} />}
    </Show>
  );
}

function PanelStage(props: { readonly state: AiPanelState; readonly stage: Stage }): JSX.Element {
  const { state, stage } = props;
  switch (stage.kind) {
    case "Loading":
      return (
        <PanelFrame single>
          <progress data-slot="single" aria-label={STR_LOADING} />
        </PanelFrame>
      );
    case "Chat":
      return <ChatStage state={state} chat={stage.chat} />;
    case "Building":
      return <BuildingStage state={state} building={stage.building} />;
    case "Review":
      // The question bank page has a frame of its own.
      return <QuestionBankPage state={stage.bank} />;
    case "Ready":
      return (
        <PanelFrame single>
          <ReadyCard onPreview={() => previewJig(state)} onAddMore={() => goToRouteJig(state.editor, "Landing")} />
        </PanelFrame>
      );
  }
}

function ChatStage(props: { readonly state: AiPanelState; readonly chat: AiCreatorState }): JSX.Element {
  const { state, chat } = props;
  routedEffect(
    () => chat.building.signal(),
    (isStarting) => onBuildStarting(state, chat, isStarting),
  );
  routedEffect(
    () => chat.started.signal(),
    (started) => {
      if (started !== null) onBuildStarted(state, started);
    },
  );
  routedEffect(
    () => chat.made.signal(),
    (made) => {
      if (made !== null) void openMadeJig(state, made);
    },
  );
  return (
    <PanelFrame>
      <ChatView state={chat} onClose={() => void closePanel(state, chat)} />
    </PanelFrame>
  );
}

function BuildingStage(props: { readonly state: AiPanelState; readonly building: BuildingState }): JSX.Element {
  const { state, building } = props;
  routedEffect(
    () => ({ event: building.event.signal() }),
    ({ event }) => {
      if (event === "review") reviewQuestions(state, building);
      else if (event === "done") void finishPanel(state);
      else if (event === "start-again") void startAgain(state, building);
    },
  );
  return (
    <PanelFrame single>
      <BuildingView state={building} />
    </PanelFrame>
  );
}
