// The settings step of Embed and Video: its open tab, the settings of the embed or the instructions.
//
// Owns: entry/module/{embed,video}/edit/src/base/sidebar/step_3/state.rs.
// Consumers: ./step-3-embed-video.tsx. Cases: step-3-embed-video.test.tsx.
import type { ModuleAssist } from "../../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../../lib/mutable";
import type { HistoryState } from "../../../../../../../shell/edit/history/state";
import { createEmbedSettings, type EmbedSettingsState } from "../../../../embed/settings/state";
import { createInstructionsEditor, type InstructionsEditorState } from "../../../../../../../systems/instructions/editor/state";
import type { EmbedSticker, Sticker, Stickers } from "../../../../../../../systems/stickers/state";
import type { DesignRawData } from "../../../../../raw-data";
import type { ContinueNext } from "../../continue-next";
import type { SidebarState } from "../state";

/** The part of a kind's base that this step uses. */
export interface Step3EmbedVideoBase {
  readonly history: HistoryState<DesignRawData>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly stickers: Stickers;
  readonly embed: Mutable<EmbedSticker | null>;
  readonly canContinue: Mutable<boolean>;
  readonly continueNextFn: ContinueNext;
}

export type Step3Tab =
  | { readonly kind: "play-settings"; readonly settings: EmbedSettingsState<Sticker> }
  | { readonly kind: "instructions"; readonly editor: InstructionsEditorState };

export interface Step3State {
  readonly noun: EmbedSettingsState["noun"];
  readonly sidebar: SidebarState<Step3EmbedVideoBase>;
  readonly tab: Mutable<Step3Tab>;
}

/** Step3::new. */
export function createStep3(sidebar: SidebarState<Step3EmbedVideoBase>, noun: Step3State["noun"]): Step3State {
  return { sidebar, noun, tab: createMutable(createTab(sidebar.base, "play-settings", noun)) };
}

/** Tab::new. */
export function createTab(base: Step3EmbedVideoBase, kind: Step3Tab["kind"], noun: Step3State["noun"]): Step3Tab {
  if (kind === "play-settings") return { kind, settings: createEmbedSettings(base.stickers, base.embed, noun) };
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
export function nextKind(state: Step3State): Step3Tab["kind"] | undefined {
  return state.tab.get().kind === "play-settings" ? "instructions" : undefined;
}
