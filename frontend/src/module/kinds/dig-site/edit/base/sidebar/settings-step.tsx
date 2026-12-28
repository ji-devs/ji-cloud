// The third step's sidebar: what a recording changes for students, then the instructions.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { ModuleAssist } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { drawn, eitherLine } from "../../../../../shell/edit/settings/either-line";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { TextAudioEditor } from "../../../../../systems/text-audio/editor/editor";
import { createTextAudioEditor, type TextAudioEditorState } from "../../../../../systems/text-audio/editor/state";
import { defaultInstructions } from "../../../common/instructions";
import { modifyContent, updateSettings, type Base } from "../state";
import { ListenIcon, PointsIcon, SpeakerIcon, TextIcon } from "./setting-icons";
import styles from "./steps.module.css";

const STR_POINTS = "When do students get the points for an artifact with your recording?";
const STR_RIGHT_AWAY = "right away";
const STR_AFTER_LISTENING = "after listening";
const STR_TEXT = "Show the information as text too?";
const STR_ONLY_RECORDING = "recording only";
const STR_WITH_TEXT = "with the text";
const STR_NO_RECORDINGS = "These are for artifacts with your recording. You have none yet, so students read the information, and get the points right away.";
const STR_WITHOUT_TEXT = "Leave this empty, and students read:";

type SettingsTab = { readonly kind: "play-settings" } | { readonly kind: "instructions"; readonly editor: TextAudioEditorState };
const KINDS: readonly SettingsTab["kind"][] = ["play-settings", "instructions"];

function createTab(base: Base, kind: SettingsTab["kind"]): SettingsTab {
  if (kind === "play-settings") return { kind };
  const save = (instructions: ModuleAssist, alsoHistory: boolean): void => modifyContent(base, (content) => void (content.instructions = instructions), !alsoHistory);
  return { kind, editor: createTextAudioEditor(base.instructions, { save }, "Instructions") };
}

export function SettingsStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base, tabKind } = untrack(() => props.sidebar);
  const tab = createMutable(createTab(base, "play-settings"));
  base.continueNextFn.set(() => {
    if (tab.get().kind === "instructions") return false;
    tab.set(createTab(base, "instructions"));
    return true;
  });
  return (
    <StepTabs<SettingsTab> tab={tab} tabKind={tabKind} kinds={KINDS} sizeable={false} inheritOverflow onOpenTab={(kind) => tab.set(createTab(base, kind))}>
      {(open) => (open.kind === "play-settings" ? <RecordingSettings base={base} /> : <Instructions base={base} editor={open.editor} />)}
    </StepTabs>
  );
}

function RecordingSettings(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const settings = base.playSettings;
  const lines = [
    eitherLine({
      label: STR_POINTS,
      off: drawn("points-right-away", STR_RIGHT_AWAY, PointsIcon),
      on: drawn("points-after-listening", STR_AFTER_LISTENING, ListenIcon),
      isOn: () => settings.signal().listen_to_end,
      onChange: (listen_to_end) => updateSettings(base, { listen_to_end }),
    }),
    eitherLine({
      label: STR_TEXT,
      off: drawn("recording-only", STR_ONLY_RECORDING, SpeakerIcon),
      on: drawn("with-text", STR_WITH_TEXT, TextIcon),
      isOn: () => settings.signal().show_text,
      onChange: (show_text) => updateSettings(base, { show_text }),
    }),
  ];
  return (
    <>
      <Settings state={{ lines }} />
      <Show when={base.artifacts.signal().every(({ audio }) => audio === null)}>
        <p class={styles["note"]}>{STR_NO_RECORDINGS}</p>
      </Show>
    </>
  );
}

function Instructions(props: { readonly base: Base; readonly editor: TextAudioEditorState }): JSX.Element {
  const { base, editor } = untrack(() => ({ base: props.base, editor: props.editor }));
  const hasText = (): boolean => (base.instructions.signal().text ?? "").trim() !== "";
  return (
    <>
      <TextAudioEditor state={editor} />
      <Show when={!hasText()}>
        <p class={styles["note"]}>
          {STR_WITHOUT_TEXT}
          <q class={styles["quote"]}>{defaultInstructions(base.playSettings.signal(), base.artifacts.signal().length)}</q>
        </p>
      </Show>
    </>
  );
}
