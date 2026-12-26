// The third step's sidebar: what to do on the stage, or the audio and the label of the selected area.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: ../sidebar.tsx. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import type { Mutable } from "../../../../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../../../../lib/routed";
import { HebrewButtons } from "../../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { InputWrapper } from "../../../../../../../ui/input-wrapper/input-wrapper";
import { MenuTabs } from "../../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab, type MenuTabKind } from "../../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../../ui/tabs/tab";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";
import { SidebarEmpty } from "../../../../../../shell/edit/components/sidebar-empty";
import { AudioInput } from "../../../../../../systems/audio-input/audio-input";
import { setTraceText } from "../../../../../../systems/traces/edit/actions";
import { traceAudioSignal } from "../../../../../../systems/traces/edit/state";
import { STR_EMPTY_SELECTION, STR_LABEL, STR_PLACEHOLDER } from "../../../strings";
import type { Base } from "../../state";
import { startPreview } from "./actions";
import { InteractionDeleteAction } from "./interaction-delete-action";
import { InteractionPreviewAction } from "./interaction-preview-action";
import { createSelectedTab, createTab, nextKind, type Step3Tab } from "./state";
import { TappingBoardInteractionLabel } from "./tapping-board-interaction-label";

const TABS: readonly MenuTabKind[] = ["audio", "label"];

interface SidebarProps {
  /** Read once. */
  readonly sidebar: SidebarState<Base>;
}

export function Step3(props: SidebarProps): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const { selectedIndex } = sidebar.base.traces;
  const selectedTab = createSelectedTab();
  const hasSelection = routedMemo(() => selectedIndex.signal() !== null);
  return (
    <Show when={emitted(hasSelection)} fallback={<NoSelection sidebar={sidebar} />}>
      <Selection sidebar={sidebar} selectedTab={selectedTab} />
    </Show>
  );
}

interface SelectionProps extends SidebarProps {
  readonly selectedTab: Mutable<MenuTabKind>;
}

/** The sidebar's tab_kind stays as it is (step_3/dom.rs:77-84), and Continue goes on to the next step. */
function NoSelection(props: SidebarProps): JSX.Element {
  untrack(() => props.sidebar).base.continueNextFn.set(() => false);
  return <SidebarEmpty label={STR_EMPTY_SELECTION} imagePath="module/_common/edit/sidebar/illustration-trace-area.svg" />;
}

function Selection(props: SelectionProps): JSX.Element {
  const { sidebar, selectedTab } = untrack(() => ({ ...props }));
  // Every change of the tab makes all the tabs anew (step_3/dom.rs:26-75).
  return (
    <Show when={selectedTab.signal()} keyed>
      {(kind) => <Tabs sidebar={sidebar} selectedTab={selectedTab} kind={kind} />}
    </Show>
  );
}

interface TabsProps extends SelectionProps {
  readonly kind: MenuTabKind;
}

function Tabs(props: TabsProps): JSX.Element {
  const { sidebar, selectedTab, kind } = untrack(() => ({ ...props }));
  const { base } = sidebar;
  sidebar.tabKind.set(kind);
  base.continueNextFn.set(() => {
    const next = nextKind(kind);
    if (next === undefined) return false;
    selectedTab.setNeq(next);
    return true;
  });
  // A new object, and so a new body, for each area that is selected.
  const tab = routedMemo<Step3Tab | undefined>(() => {
    const index = base.traces.selectedIndex.signal();
    return index === null ? undefined : createTab(base, kind, index);
  });
  return (
    <MenuTabs
      tabs={
        <For each={TABS}>
          {(tabKind) => (
            <Tab
              state={createMenuTab({ kind: tabKind, sizeable: false, enabled: true, active: () => tabKind === kind, onClick: () => selectedTab.setNeq(tabKind) })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        // Inherited overflow, or the Hebrew helpers above the text would be cut off.
        <ModuleSidebarBody host={{ "data-slot": "body", style: { overflow: "inherit" } }}>
          <Show when={emitted(tab)} keyed>
            {(open) => (open.kind === "audio" ? <AudioInput state={open.input} /> : <Label base={base} index={open.index} text={open.text} />)}
          </Show>
        </ModuleSidebarBody>
      }
    />
  );
}

interface LabelProps {
  /** All read once. */
  readonly base: Base;
  readonly index: number;
  readonly text: Mutable<string | null>;
}

const textOf = (element: HTMLTextAreaElement): string | null => (element.value === "" ? null : element.value);

function Label(props: LabelProps): JSX.Element {
  const { base, index, text } = untrack(() => ({ ...props }));
  const listen = (element: HTMLTextAreaElement): void => {
    onCapture("input", () => text.set(textOf(element)))(element);
    onCapture("change", () => setTraceText(base.traces, index, textOf(element)))(element);
  };
  const isEmpty = (): boolean => text.signal() === null;
  const isSilent = (): boolean => isEmpty() && traceAudioSignal(base.traces, index) === null;
  const remove = (): void => {
    text.setNeq(null);
    setTraceText(base.traces, index, null);
  };
  return (
    <TappingBoardInteractionLabel
      delete={
        <Show when={!isEmpty()}>
          <InteractionDeleteAction host={{ "data-slot": "delete", ref: onCapture("click", remove) }} />
        </Show>
      }
      mainAction={<InteractionPreviewAction disabled={isSilent()} host={{ "data-slot": "main-action", ref: onCapture("click", () => startPreview(base, index)) }} />}
    >
      <InputWrapper label={STR_LABEL} hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}>
        <textarea dir="auto" value={text.signal() ?? ""} placeholder={STR_PLACEHOLDER} rows={4} data-testid="tappingBoard.labelText" ref={listen} />
      </InputWrapper>
    </TappingBoardInteractionLabel>
  );
}
