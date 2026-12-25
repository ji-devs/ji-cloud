// The character budget, what was used of it, and the button that sets that to zero
// (frontend/apps/crates/entry/admin/src/search_settings/dom.rs:241-275).
// Consumers: settings-form.tsx. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { charsCostUsd, formatCount, formatTenths, formatUsd, parseCharBudget, USD_PER_MILLION_CHARS } from "./numbers";
import styles from "./search-settings.module.css";
import type { SearchSettingsState } from "./state";

const STR_HEADING = "Character budget";
const STR_LABEL = "Maximum characters to send to Google Translate";
const STR_RESET = "Reset characters used";

export interface BudgetSectionProps {
  state: SearchSettingsState;
}

export function BudgetSection(props: BudgetSectionProps): JSX.Element {
  const hint = (): string => {
    const budget = parseCharBudget(props.state.charBudget.signal());
    if (!budget.ok) return budget.error;
    return `${formatCount(budget.value)} characters, about ${formatUsd(charsCostUsd(budget.value))} at $${USD_PER_MILLION_CHARS} per million characters`;
  };
  const usage = (): string => {
    const saved = props.state.loaded.signal();
    if (saved === null) return "";
    const { contentTranslationCharsUsed: used, contentTranslationCharBudget: budget } = saved;
    const percent = budget > 0 ? ` (${formatTenths((used / budget) * 100)}%)` : "";
    return `Characters used so far: ${formatCount(used)} of ${formatCount(budget)}${percent} — ${formatUsd(charsCostUsd(used))} spent`;
  };
  return (
    <section class={styles["section"]}>
      <h2 class={styles["heading"]}>{STR_HEADING}</h2>
      <InputWrapper label={STR_LABEL} host={{ class: styles["budget"] }}>
        <input
          type="text"
          inputmode="numeric"
          value={props.state.charBudget.signal()}
          ref={(element) => onCapture("input", () => props.state.charBudget.setNeq(element.value))(element)}
        />
      </InputWrapper>
      <p class={[styles["text"], styles["hint"]]}>{hint()}</p>
      <p class={styles["text"]}>{usage()}</p>
      <ButtonRect kind="outline" color="blue" size="small" disabled={props.state.saving.signal()} host={{ ref: onCapture("click", () => props.state.confirmReset.set(true)) }}>
        {STR_RESET}
      </ButtonRect>
    </section>
  );
}
