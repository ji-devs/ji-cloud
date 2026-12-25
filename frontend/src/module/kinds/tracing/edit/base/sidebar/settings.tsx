// The Settings step's sidebar: the play settings, the instructions and the feedback.
//
// Owns: entry/module/tracing/edit/src/base/sidebar/settings.rs. Consumers: sidebar.tsx.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { InstructionsEditor } from "../../../../../systems/instructions/editor/editor";
import { createInstructionsEditor, type InstructionsEditorState } from "../../../../../systems/instructions/editor/state";
import { STR_TRY_IT } from "../../strings";
import { goToPreview, setPassingScore, updatePlaySettings } from "../actions";
import { modifyContent, saveContent, type Base } from "../state";
import { TracingSettings } from "./tracing-settings";

/** A new object is a new tab body, also when the open tab is clicked. */
type SettingsTab = { readonly kind: "play-settings" } | { readonly kind: "instructions" | "feedback"; readonly editor: InstructionsEditorState };

function createTab(base: Base, kind: SettingsTab["kind"]): SettingsTab {
  if (kind === "play-settings") return { kind };
  const editor = createInstructionsEditor(
    base[kind],
    {
      save: (assist, alsoHistory) =>
        (alsoHistory ? modifyContent : saveContent)(base.history, (content) => {
          content.base[kind] = assist;
        }),
    },
    kind === "instructions" ? "Instructions" : "Feedback",
  );
  return { kind, editor };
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
      {(open) =>
        open.kind !== "play-settings" ? (
          <InstructionsEditor state={open.editor} />
        ) : (
          <TracingSettings settings={base.playSettings.signal()} onPassingScore={(score, isCommit) => setPassingScore(base, score, isCommit)} onChange={(change) => updatePlaySettings(base, change)}>
            <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => goToPreview(base)) }}>
              {STR_TRY_IT}
            </ButtonRect>
          </TracingSettings>
        )
      }
    </StepTabs>
  );
}
