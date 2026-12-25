// The settings step of Cover and Poster: its open tab, the play settings or the instructions.
//
// Owns: entry/module/{cover,poster}/edit/src/base/sidebar/step_3/state.rs.
// Consumers: ./step-3-cover-poster.tsx. Cases: step-3.test.tsx.
import type { ModuleAssist } from "../../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../../lib/mutable";
import type { HistoryState } from "../../../../../../../shell/edit/history/state";
import { createInstructionsEditor, type InstructionsEditorState } from "../../../../../../../systems/instructions/editor/state";
import type { DesignRawData } from "../../../../../raw-data";
import type { ContinueNext } from "../../continue-next";
import type { SidebarState } from "../state";
import { createPlaySettings, type PlaySettingsState } from "./play-settings/state";

/** The part of a kind's base that this step uses. */
export interface Step3Base {
  readonly history: HistoryState<DesignRawData>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly continueNextFn: ContinueNext;
}

export type Step3Tab<Base> =
  | { readonly kind: "play-settings"; readonly settings: PlaySettingsState<Base> }
  | { readonly kind: "instructions"; readonly editor: InstructionsEditorState };

export interface Step3State<Base extends Step3Base> {
  readonly sidebar: SidebarState<Base>;
  readonly tab: Mutable<Step3Tab<Base>>;
}

/** Step3::new. */
export function createStep3<Base extends Step3Base>(sidebar: SidebarState<Base>): Step3State<Base> {
  return { sidebar, tab: createMutable(createTab(sidebar.base, "play-settings")) };
}

/** Tab::new. */
export function createTab<Base extends Step3Base>(base: Base, kind: Step3Tab<Base>["kind"]): Step3Tab<Base> {
  if (kind === "play-settings") return { kind, settings: createPlaySettings(base) };
  const save = (instructions: ModuleAssist, alsoHistory: boolean): void => {
    const modify = (raw: DesignRawData): void => {
      if (raw.content !== null) raw.content.base.instructions = instructions;
    };
    if (alsoHistory) base.history.pushModify(modify);
    else base.history.saveCurrentModify(modify);
  };
  return { kind, editor: createInstructionsEditor(base.instructions, { save }, "Instructions") };
}

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind<Base extends Step3Base>(state: Step3State<Base>): Step3Tab<Base>["kind"] | undefined {
  return state.tab.get().kind === "play-settings" ? "instructions" : undefined;
}
