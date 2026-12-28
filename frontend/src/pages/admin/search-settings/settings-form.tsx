// The form of the search settings (frontend/apps/crates/entry/admin/src/search_settings/dom.rs:114-150,277-311).
// Consumers: search-settings.tsx. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { save } from "./actions";
import { BudgetSection } from "./budget-section";
import { LanguagesSection } from "./languages-section";
import { formatCount, formatUsd } from "./numbers";
import styles from "./search-settings.module.css";
import type { SearchSettingsState } from "./state";
import { TranslationSection } from "./translation-section";

const STR_ESTIMATE_HEADING = "Estimate";
const STR_ESTIMATE_HINT = "What translating the activity text that isn't translated yet would cost, for the saved languages.";
const STR_JIGS_LEFT = "JIGs left to translate";
const STR_CHARACTERS = "Characters";
const STR_COST = "Estimated cost";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";

export interface SettingsFormProps {
  state: SearchSettingsState;
}

export function SettingsForm(props: SettingsFormProps): JSX.Element {
  const estimate = () => props.state.loaded.signal()?.estimate;
  const count = (value: number | undefined): string => (value === undefined ? "" : formatCount(value));
  const cost = (): string => {
    const usd = estimate()?.costUsd;
    return usd === undefined ? "" : formatUsd(usd);
  };
  return (
    <div style={{ display: "contents" }}>
      <TranslationSection state={props.state} />
      <LanguagesSection state={props.state} />
      <BudgetSection state={props.state} />
      <section class={styles["section"]}>
        <h2 class={styles["heading"]}>{STR_ESTIMATE_HEADING}</h2>
        <p class={[styles["text"], styles["hint"]]}>{STR_ESTIMATE_HINT}</p>
        <dl class={styles["stats"]}>
          <dt class={styles["statName"]}>{STR_JIGS_LEFT}</dt>
          <dd class={styles["statValue"]}>{count(estimate()?.jigCount)}</dd>
          <dt class={styles["statName"]}>{STR_CHARACTERS}</dt>
          <dd class={styles["statValue"]}>{count(estimate()?.chars)}</dd>
          <dt class={styles["statName"]}>{STR_COST}</dt>
          <dd class={styles["statValue"]}>{cost()}</dd>
        </dl>
      </section>
      <Show when={props.state.saveError.signal() !== null}>
        <p class={[styles["text"], styles["error"]]}>{props.state.saveError.signal()}</p>
      </Show>
      <div class={styles["actions"]}>
        <ButtonRect kind="filled" color="blue" disabled={props.state.saving.signal()} host={{ ref: onCapture("click", () => save(props.state)) }}>
          {props.state.saving.signal() ? STR_SAVING : STR_SAVE}
        </ButtonRect>
      </div>
    </div>
  );
}
