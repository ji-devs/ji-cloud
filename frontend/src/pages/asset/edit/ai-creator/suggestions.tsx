// The topics that the calendar suggests (frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:384-437).
// Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Chips } from "./chips";
import { plural } from "./lines";
import type { AiCreatorState } from "./state";
import { SuggestionCard } from "./suggestion-card";
import styles from "./suggestions.module.css";
import { pickTopic, somethingElse } from "./turns";

const STR_SOMETHING_ELSE = "Something else";
const STR_NEXT_PARSHA = "Next week's parsha";
const STR_THIS_PARSHA = "THIS WEEK'S PARSHA";
const STR_TODAY = "STARTS TODAY";
const STR_IN_A_WEEK = "COMING UP · IN A WEEK";

/** A day of the calendar without a time zone, "2026-12-04". */
function dayLabel(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

/** "4 December" */
function dayAndMonth(day: string): string {
  return `${dayLabel(day, { day: "numeric" })} ${dayLabel(day, { month: "long" })}`;
}

function comingUp(days: number): string {
  if (days === 0) return STR_TODAY;
  return days === 7 ? STR_IN_A_WEEK : `COMING UP · IN ${plural(days, "DAY", "DAYS")}`;
}

function makeOneOn(name: string): string {
  return `Make one on ${name}`;
}

function parshaTopic(name: string): string {
  return `Parashat ${name}`;
}

export function Suggestions(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  const suggestions = () => state.suggestions.signal();
  const next = () => suggestions()?.next_parsha ?? null;
  const pickChip = (index: number, label: string): void => {
    const parsha = next();
    if (index === 1 && parsha !== null) pickTopic(state, parshaTopic(parsha.name), label);
    else somethingElse(state);
  };
  return (
    <div class={styles["list"]}>
      <Show when={suggestions()?.holiday}>
        {(holiday) => (
          <SuggestionCard
            icon="📅"
            kicker={comingUp(holiday().days_until)}
            name={holiday().name}
            sub={`Starts at sundown, ${dayLabel(holiday().erev_date, { weekday: "long" })} ${dayAndMonth(holiday().erev_date)}`}
            button={makeOneOn(holiday().name)}
            primary
            onPick={() => pickTopic(state, holiday().name, makeOneOn(holiday().name))}
          />
        )}
      </Show>
      <Show when={suggestions()?.parsha}>
        {(parsha) => (
          <SuggestionCard
            icon="📖"
            kicker={STR_THIS_PARSHA}
            name={parsha().name}
            sub={`Read this Shabbat, ${dayAndMonth(parsha().shabbat_date)}`}
            button={makeOneOn(parsha().name)}
            onPick={() => pickTopic(state, parshaTopic(parsha().name), makeOneOn(parsha().name))}
          />
        )}
      </Show>
      <Chips chips={[STR_SOMETHING_ELSE, ...(next() === null ? [] : [STR_NEXT_PARSHA])].map((label) => ({ label }))} onPick={pickChip} />
    </div>
  );
}
