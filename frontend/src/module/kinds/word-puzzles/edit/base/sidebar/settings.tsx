// The sidebar of the settings step: the settings of the puzzle, the instructions and the feedback, each in its tab.
//
// Owns: entry/module/word-puzzles/edit/src/base/sidebar/settings.rs. Consumers: ./sidebar.tsx.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { ModuleAssist } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { TextAudioEditor } from "../../../../../systems/text-audio/editor/editor";
import { createTextAudioEditor, type TextAudioEditorState } from "../../../../../systems/text-audio/editor/state";
import { modifyContent, saveContent, type Base } from "../state";
import { PlaySettings } from "./play-settings";

/** A new object is a new tab body. */
type SettingsTab = { readonly kind: "play-settings" } | { readonly kind: "instructions" | "feedback"; readonly editor: TextAudioEditorState };

function createTab(base: Base, kind: SettingsTab["kind"]): SettingsTab {
  if (kind === "play-settings") return { kind };
  const save = (assist: ModuleAssist, alsoHistory: boolean): void => {
    base[kind].set(assist);
    (alsoHistory ? modifyContent : saveContent)(base.history, (content) => {
      content.base[kind] = assist;
    });
  };
  return { kind, editor: createTextAudioEditor(base[kind], { save }, kind === "instructions" ? "Instructions" : "Feedback") };
}

const NEXT = { "play-settings": "instructions", instructions: "feedback", feedback: undefined } as const;

export function SettingsStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base, tabKind } = untrack(() => props.sidebar);
  const tab = createMutable(createTab(base, "play-settings"));
  base.continueNextFn.set(() => {
    const next = NEXT[tab.get().kind];
    if (next === undefined) return false;
    tab.set(createTab(base, next));
    return true;
  });
  return (
    <StepTabs<SettingsTab>
      tab={tab}
      tabKind={tabKind}
      kinds={["play-settings", "instructions", "feedback"]}
      sizeable
      inheritOverflow
      onOpenTab={(kind) => tab.set(createTab(base, kind))}
    >
      {(open) => (open.kind === "play-settings" ? <PlaySettings base={base} /> : <TextAudioEditor state={open.editor} />)}
    </StepTabs>
  );
}
