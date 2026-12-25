// The fourth step: the play settings and the instructions. Its open tab.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_4/state.rs.
// Legacy behavior: step_4/state.rs:34-39 (PB-Q-tapping-board-06): no Feedback tab, although the module has a feedback.
// Consumers: ./step-4.tsx. Cases: ../sidebar.test.tsx.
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
  | { readonly kind: "instructions"; readonly editor: InstructionsEditorState };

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
      return {
        kind,
        editor: createInstructionsEditor(
          base.instructions,
          {
            save: (instructions, alsoHistory) =>
              (alsoHistory ? modifyContent : saveContent)(base.history, (content) => {
                content.base.instructions = instructions;
              }),
          },
          "Instructions",
        ),
      };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(state: Step4State): Step4Tab["kind"] | undefined {
  return state.tab.get().kind === "play-settings" ? "instructions" : undefined;
}

export function openTab(state: Step4State, kind: Step4Tab["kind"]): void {
  state.tab.set(createTab(state.sidebar.base, kind));
}
