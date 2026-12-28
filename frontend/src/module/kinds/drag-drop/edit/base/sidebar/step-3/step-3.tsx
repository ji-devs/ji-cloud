// The third step's sidebar. The work is done on the stage; the sidebar says what to do, and has the audio of an item.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: ../../init.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import { StepTabs } from "../../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { SidebarEmpty } from "../../../../../../shell/edit/components/sidebar-empty";
import { AudioInput } from "../../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../../systems/audio-input/state";
import { STR_SELECT_FOR_AUDIO, STR_SIDEBAR_SELECT, STR_SIDEBAR_TRACE } from "../../../strings";
import { setDragItemAudio } from "../../actions";
import { selectedItemKind, type Base } from "../../state";
import type { Sidebar } from "../state";
import { ModuleSidebarDragPrompt } from "./module-sidebar-drag-prompt";
import { createStep3, nextKind, openTab, showOnStage, type Step3Tab } from "./state";

export function Step3(props: { readonly sidebar: Sidebar }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const { base, tabKind } = sidebar;
  const state = createStep3(sidebar);
  base.continueNextFn.set(() => {
    const kind = nextKind(state);
    if (kind === undefined) return false;
    openTab(state, kind);
    return true;
  });
  // Each new tab, also of the same kind.
  routedEffect(
    () => state.tab.signal(),
    (tab) => showOnStage(state, tab),
  );
  return (
    <StepTabs<Step3Tab> tab={state.tab} tabKind={tabKind} kinds={["select", "audio", "trace", "place"]} sizeable onOpenTab={(kind) => openTab(state, kind)}>
      {({ kind }) => {
        switch (kind) {
          case "select":
            return <SidebarEmpty label={STR_SIDEBAR_SELECT} imagePath="module/_common/edit/sidebar/illustration-select-item.svg" />;
          case "audio":
            return <ItemAudio base={base} />;
          case "trace":
            return <SidebarEmpty label={STR_SIDEBAR_TRACE} imagePath="module/_common/edit/sidebar/illustration-trace-area.svg" />;
          case "place":
            return <ModuleSidebarDragPrompt />;
        }
      }}
    </StepTabs>
  );
}

function ItemAudio(props: { readonly base: Base }): JSX.Element {
  const { base } = props;
  // A new object, and so a new audio input, each time an item is selected, also the same one: a recording ends there.
  const selected = routedMemo(() => {
    const item = selectedItemKind(base);
    return item === null || item.kind === "Static" ? null : { index: item.index, audio: item.kind.audio };
  });
  return (
    <span>
      <Show when={emitted(selected)} keyed fallback={<div>{STR_SELECT_FOR_AUDIO}</div>}>
        {({ index, audio }) => (
          <AudioInput
            state={createAudioInput({
              extAudio: audio.signal,
              onAdd: (added) => setDragItemAudio(base, index, added),
              onDelete: () => setDragItemAudio(base, index, null),
            })}
          />
        )}
      </Show>
    </span>
  );
}
