// The languages that activity text is translated into
// (frontend/apps/crates/entry/admin/src/search_settings/dom.rs:205-239).
// Consumers: settings-form.tsx. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { JIG_LANGUAGES } from "../../../lib/languages";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";
import { jigLanguageToGoogle } from "./numbers";
import styles from "./search-settings.module.css";
import type { SearchSettingsState } from "./state";

const STR_HEADING = "Target languages";
const STR_HINT = "Activity text is translated into each language that is checked here.";

export interface LanguagesSectionProps {
  state: SearchSettingsState;
}

export function LanguagesSection(props: LanguagesSectionProps): JSX.Element {
  const toggle = (code: string, value: boolean): void => {
    const languages = new Set(props.state.languages.get());
    if (value) languages.add(code);
    else languages.delete(code);
    props.state.languages.set(languages);
  };
  return (
    <section class={styles["section"]}>
      <h2 class={styles["heading"]}>{STR_HEADING}</h2>
      <p class={[styles["text"], styles["hint"]]}>{STR_HINT}</p>
      <div class={styles["languages"]}>
        <For each={JIG_LANGUAGES}>
          {({ code, displayName }) => {
            const google = jigLanguageToGoogle(code);
            return <InputCheckbox label={displayName} checked={props.state.languages.signal().has(google)} onToggle={({ value }) => toggle(google, value)} />;
          }}
        </For>
      </div>
    </section>
  );
}
