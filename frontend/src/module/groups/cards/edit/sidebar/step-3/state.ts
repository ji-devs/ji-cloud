// The settings step of the card editors: its open tab, with the editor that a tab of texts needs.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_3/state.rs.
// Consumers: ./step-3.tsx, ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import type { ModuleAssist } from "../../../../../../contract/index";
import { panic } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../ui/tabs/state";
import { createInstructionsEditor, type InstructionsEditorState } from "../../../../../systems/instructions/editor/state";
import { getContent, type CardsBase, type CardsRawData } from "../../state";
import type { SidebarState } from "../state";

/** A new object is a new tab body, also when the open tab is clicked. */
export type Step3Tab =
  | { readonly kind: "play-settings" }
  | { readonly kind: "instructions"; readonly editor: InstructionsEditorState }
  | { readonly kind: "feedback"; readonly editor: InstructionsEditorState };

export interface Step3State<RawData extends CardsRawData, Extra> {
  readonly sidebar: SidebarState<RawData, Extra>;
  readonly tab: Mutable<Step3Tab>;
}

export function createStep3<RawData extends CardsRawData, Extra>(sidebar: SidebarState<RawData, Extra>): Step3State<RawData, Extra> {
  const { base } = sidebar;
  return { sidebar, tab: createMutable(createTab(base, base.debug.step3Tab ?? "play-settings")) };
}

export function createTab<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, kind: MenuTabKind): Step3Tab {
  switch (kind) {
    case "play-settings":
      return { kind };
    case "instructions":
      return { kind, editor: createInstructionsEditor(base.instructions, { save: saveAssist(base, kind) }, "Instructions") };
    case "feedback":
      return { kind, editor: createInstructionsEditor(base.feedback, { save: saveAssist(base, kind) }, "Feedback") };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}

/** Legacy behavior: step_3/state.rs:92-137 (PB-Q-memory-12): one undo step for all that was typed until the field is left. */
function saveAssist<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, kind: "instructions" | "feedback") {
  return (assist: ModuleAssist, alsoHistory: boolean): void => {
    const modify = (raw: RawData): void => {
      const content = getContent(raw);
      if (content !== undefined) content[kind] = assist;
    };
    if (alsoHistory) base.history.pushModify(modify);
    else base.history.saveCurrentModify(modify);
  };
}

/** next_kind: Continue goes from the settings to the instructions, and from there on to the next step. */
export function nextKind<RawData extends CardsRawData, Extra>(state: Step3State<RawData, Extra>): MenuTabKind | undefined {
  return state.sidebar.tabKind.get() === "play-settings" ? "instructions" : undefined;
}
