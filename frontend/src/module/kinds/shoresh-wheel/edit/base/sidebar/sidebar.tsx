// The sidebar of the open step: what to play with, then the settings, the instructions and the feedback. The preview has none.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { ModuleAssist } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { TextAudioEditor } from "../../../../../systems/text-audio/editor/editor";
import { createTextAudioEditor, type TextAudioEditorState } from "../../../../../systems/text-audio/editor/state";
import { modifyContent, type Base } from "../state";
import { PlaySettings } from "./play-settings";
import { VerbParts } from "./verb-parts";

const STEPS = { One: ContentStep, Two: SettingsStep, Three: undefined };

export function ShoreshWheelSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar state={props.state} steps={STEPS} />;
}

interface StepProps {
  /** Read once. */
  readonly sidebar: SidebarState<Base>;
}

function ContentStep(props: StepProps): JSX.Element {
  return (
    <ModuleSidebarBody>
      <VerbParts base={props.sidebar.base} />
    </ModuleSidebarBody>
  );
}

type AssistKind = "instructions" | "feedback";
/** A new object is a new tab body. */
type SettingsTab = { readonly kind: "play-settings" } | { readonly kind: AssistKind; readonly editor: TextAudioEditorState };

function createTab(base: Base, kind: SettingsTab["kind"]): SettingsTab {
  if (kind === "play-settings") return { kind };
  const save = (assist: ModuleAssist, alsoHistory: boolean): void => {
    base[kind].set(assist);
    modifyContent(base, (content) => void (content.base[kind] = assist), !alsoHistory);
  };
  return { kind, editor: createTextAudioEditor(base[kind], { save }, kind === "instructions" ? "Instructions" : "Feedback") };
}

function SettingsStep(props: StepProps): JSX.Element {
  const { base, tabKind } = untrack(() => props.sidebar);
  // Spin & explore verbs has no end to give feedback at.
  const kinds: readonly SettingsTab["kind"][] = base.mode === "ExploreVerbs" ? ["play-settings", "instructions"] : ["play-settings", "instructions", "feedback"];
  const tab = createMutable(createTab(base, "play-settings"));
  base.continueNextFn.set(() => {
    const next = kinds[kinds.indexOf(tab.get().kind) + 1];
    if (next === undefined) return false;
    tab.set(createTab(base, next));
    return true;
  });
  return (
    <StepTabs<SettingsTab> tab={tab} tabKind={tabKind} kinds={kinds} sizeable inheritOverflow onOpenTab={(kind) => tab.set(createTab(base, kind))}>
      {(open) => (open.kind === "play-settings" ? <PlaySettings base={base} /> : <TextAudioEditor state={open.editor} />)}
    </StepTabs>
  );
}
