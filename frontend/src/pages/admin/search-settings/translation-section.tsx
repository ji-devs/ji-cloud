// Whether the text of activities is translated (frontend/apps/crates/entry/admin/src/search_settings/dom.rs:152-203).
// Consumers: settings-form.tsx. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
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
  return (
    <section class={styles["section"]}>
      <h2 class={styles["heading"]}>{STR_HEADING}</h2>
      <p class={[styles["text"], styles["warning"]]}>{STR_WARNING}</p>
      <div class={styles["switchRow"]}>
        {/* Legacy behavior: the place of a switch that never showed, as the page did not load its element, so nobody could
            turn the translation on or off here, and its question never opened (search_settings/dom.rs:159-178,
            elements/src/_bundles/admin/imports.ts, PB-Q-admin-curation-63). */}
        <span />
        <span>{props.state.enabled.signal() ? STR_ON : STR_OFF}</span>
      </div>
      <p class={[styles["text"], styles["hint"]]}>{saved()}</p>
    </section>
  );
}
