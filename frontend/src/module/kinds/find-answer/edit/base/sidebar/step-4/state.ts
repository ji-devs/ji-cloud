// The fourth step: the play settings, the instructions and the feedback. Its open tab.
//
// Owns: entry/module/find-answer/edit/src/base/sidebar/step_4/state.rs.
// Consumers: ./step-4.tsx. Cases: ../sidebar.test.tsx.
import type { ModuleAssist } from "../../../../../../../contract/index";
import { panic } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createPlaySettings, type PlaySettingsState } from "../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { createInstructionsEditor, type InstructionsEditorState } from "../../../../../../systems/instructions/editor/state";
import { settings as debugSettings } from "../../../debug";
import { modifyContent, saveContent, type Base } from "../../state";

/** A new object is a new tab body, also when the open tab is clicked. */
export type Step4Tab =
  | { readonly kind: "play-settings"; readonly settings: PlaySettingsState<Base> }
  | { readonly kind: "instructions"; readonly editor: InstructionsEditorState }
  | { readonly kind: "feedback"; readonly editor: InstructionsEditorState };

export interface Step4State {
  readonly sidebar: SidebarState<Base>;
  readonly tab: Mutable<Step4Tab>;
}

/** Step4::new. */
export function createStep4(sidebar: SidebarState<Base>): Step4State {
  return { sidebar, tab: createMutable(createTab(sidebar.base, debugSettings().settingsTab ?? "play-settings")) };
}

/** Tab::new. */
export function createTab(base: Base, kind: MenuTabKind): Step4Tab {
  switch (kind) {
    case "play-settings":
      return { kind, settings: createPlaySettings(base) };
    case "instructions":
      return { kind, editor: createInstructionsEditor(base.instructions, { save: saveAssist(base, kind) }, "Instructions") };
    case "feedback":
      return { kind, editor: createInstructionsEditor(base.feedback, { save: saveAssist(base, kind) }, "Feedback") };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}

function saveAssist({ history }: Base, kind: "instructions" | "feedback") {
  return (assist: ModuleAssist, alsoHistory: boolean): void => {
    (alsoHistory ? modifyContent : saveContent)(history, (content) => {
      content.base[kind] = assist;
    });
  };
}

const NEXT: Readonly<Record<Step4Tab["kind"], Step4Tab["kind"] | undefined>> = { "play-settings": "instructions", instructions: "feedback", feedback: undefined };

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(state: Step4State): Step4Tab["kind"] | undefined {
  return NEXT[state.tab.get().kind];
}

export function openTab(state: Step4State, kind: Step4Tab["kind"]): void {
  state.tab.set(createTab(state.sidebar.base, kind));
}
