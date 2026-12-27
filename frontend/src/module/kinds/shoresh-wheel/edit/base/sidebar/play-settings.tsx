// The Settings tab: only the lines of the game that is edited.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { limitedTriesLine, numberLine, showEnglishLine } from "../../../../../groups/wheel/edit/settings-lines";
import { Settings } from "../../../../../shell/edit/settings/settings";
import type { ModuleSettingsLine } from "../../../../../shell/edit/settings/state";
import { updateSettings, type Base } from "../state";

const STR_ENGLISH = "Show what each verb means in English?";
const STR_HOW_MANY = "How many verbs?";
const STR_VERBS = "verbs";
const STR_TRIES = "How many tries for each verb?";

/** MAX_ROUNDS of shared/rust/src/domain/module/body/shoresh_wheel.rs */
const MAX_VERBS = 20;

function linesOf(base: Base): readonly ModuleSettingsLine[] {
  const { mode, playSettings } = base;
  const english = showEnglishLine({ label: STR_ENGLISH, isOn: () => playSettings.signal().show_english, onChange: (value) => updateSettings(base, { show_english: value }) });
  if (mode === "ExploreVerbs") return [english];
  const verbs = numberLine({ label: STR_HOW_MANY, button: STR_VERBS, max: MAX_VERBS, unit: ["verb", "verbs"], value: playSettings.get().rounds, onChange: (rounds) => updateSettings(base, { rounds }) });
  const tries = limitedTriesLine({ label: STR_TRIES, tries: () => playSettings.signal().tries, onChange: (value) => updateSettings(base, { tries: value }) });
  // Make the verb asks in English.
  return mode === "MakeTheVerb" ? [verbs, tries] : [verbs, tries, english];
}

export function PlaySettings(props: { readonly base: Base }): JSX.Element {
  const lines = untrack(() => linesOf(props.base));
  return <Settings state={{ lines }} />;
}
