// Whether the text of activities is translated (frontend/apps/crates/entry/admin/src/search_settings/dom.rs:152-203).
// Consumers: settings-form.tsx. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { InputSwitch } from "../../../ui/input-switch/input-switch";
import styles from "./search-settings.module.css";
import type { SearchSettingsState } from "./state";

const STR_HEADING = "Activity-text translation";
const STR_WARNING =
  "When this is on, the text inside published activities is sent to Google Translate so that JIGs can be found by searching in other languages. Google charges for every character sent, so this spends money, up to the character budget below. Nothing is sent while it is off.";
const STR_ON = "On";
const STR_OFF = "Off";
const STR_SAVED_ON = "Saved setting: on";
const STR_SAVED_OFF = "Saved setting: off";

export interface TranslationSectionProps {
  state: SearchSettingsState;
}

export function TranslationSection(props: TranslationSectionProps): JSX.Element {
  const saved = (): string => {
    const loaded = props.state.loaded.signal();
    if (loaded === null) return "";
    return loaded.contentTranslationEnabled ? STR_SAVED_ON : STR_SAVED_OFF;
  };
  const toggle = (isOn: boolean): void => {
    props.state.enabled.set(isOn);
    // Nothing to ask when it is on already, and the switch only goes back to that
    if (isOn && props.state.loaded.get()?.contentTranslationEnabled !== true) props.state.confirmEnable.set(true);
  };
  return (
    <section class={styles["section"]}>
      <h2 class={styles["heading"]}>{STR_HEADING}</h2>
      <p class={[styles["text"], styles["warning"]]}>{STR_WARNING}</p>
      <div class={styles["switchRow"]}>
        <InputSwitch label={STR_HEADING} enabled={props.state.enabled.signal()} onToggle={({ value }) => toggle(value)} />
        <span>{props.state.enabled.signal() ? STR_ON : STR_OFF}</span>
      </div>
      <p class={[styles["text"], styles["hint"]]}>{saved()}</p>
    </section>
  );
}
