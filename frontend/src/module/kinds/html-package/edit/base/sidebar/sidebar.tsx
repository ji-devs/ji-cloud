// The sidebar of the open step: the folder with what may be in it, or the instructions. The preview has none.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { ModuleAssist } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { TextAudioEditor } from "../../../../../systems/text-audio/editor/editor";
import { createTextAudioEditor } from "../../../../../systems/text-audio/editor/state";
import type { RawData } from "../../../body";
import type { Base } from "../state";
import { FolderHelp } from "./folder-help";

const STEPS = { One: UploadStep, Two: SettingsStep, Three: undefined };

export function HtmlPackageSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar state={props.state} steps={STEPS} />;
}

interface StepProps {
  /** Read once. */
  readonly sidebar: SidebarState<Base>;
}

function UploadStep(props: StepProps): JSX.Element {
  return <FolderHelp base={props.sidebar.base} />;
}

function SettingsStep(props: StepProps): JSX.Element {
  const { base, tabKind } = untrack(() => props.sidebar);
  const save = (instructions: ModuleAssist, alsoHistory: boolean): void => {
    const modify = ({ content }: RawData): void => {
      if (content !== null) content.instructions = instructions;
    };
    if (alsoHistory) base.history.pushModify(modify);
    else base.history.saveCurrentModify(modify);
  };
  const editor = createTextAudioEditor(base.instructions, { save }, "Instructions");
  return (
    <StepTabs tab={createMutable({ kind: "instructions" as const })} tabKind={tabKind} kinds={["instructions"]} sizeable={false} inheritOverflow onOpenTab={() => undefined}>
      {() => <TextAudioEditor state={editor} />}
    </StepTabs>
  );
}
