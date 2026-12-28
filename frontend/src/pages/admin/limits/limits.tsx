// The limits that admins set: how much people can make, upload and use, with what each one does
// (shared/rust/src/domain/limits.rs).
//
// Consumers: pages/admin/router. Cases: limits.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { AdminLimit, LimitName } from "../../../contract/index";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { RouteLink } from "../route-link";
import { STR_GROUPS, STR_LIMITS, type LimitGroup } from "./names";
import { changedRows, createLimitsState, load, save, typedValue, undo, type LimitsState, type Row } from "./state";
import styles from "./limits.module.css";

const STR_TITLE = "Limits";
const STR_INTRO = "Choose how much people can make, upload and use. A change counts at once, and what people already have stays. The site shows the new number when they open or reload a page.";
const STR_TRANSLATION = "The budget for translating activities is in ";
const STR_SEARCH_SETTINGS = "Search settings";
const STR_LOADING = "Loading…";
const STR_NO_LIMIT = "No limit";
const STR_OR_EMPTY = " Leave it empty for no limit.";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";
const STR_UNDO = "Undo";

const number = (value: number): string => value.toLocaleString("en-US");
const strRange = ({ lowest, highest }: AdminLimit): string => `${number(lowest)} to ${number(highest)}`;
const strHint = (limit: AdminLimit): string => `${strRange(limit)} · Default: ${limit.default === null ? STR_NO_LIMIT.toLowerCase() : number(limit.default)}`;
const strProblem = (limit: AdminLimit): string => `Use a whole number from ${strRange(limit)}.${limit.canBeUnlimited ? STR_OR_EMPTY : ""}`;
const strFix = (name: string, more: number): string => `Check “${name}”${more === 0 ? "" : ` and ${more} more`}`;
const strChanges = (count: number): string => (count === 1 ? "1 change" : `${count} changes`);

const fieldId = (name: LimitName): string => `limit-${name}`;

export function LimitsPage(): JSX.Element {
  const state = createLimitsState();
  load(state);
  // The browser asks before a refresh or a closed tab loses what was typed.
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (untrack(() => changedRows(state)).length > 0) event.preventDefault();
    },
    { passive: false },
  );
  return (
    <div data-component="LimitsPage" class={styles["main"]}>
      <header class={styles["header"]}>
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <p class={styles["text"]}>{STR_INTRO}</p>
        <p class={styles["text"]}>
          {STR_TRANSLATION}
          <RouteLink route="SearchSettings">{STR_SEARCH_SETTINGS}</RouteLink>.
        </p>
      </header>
      <Show
        when={state.rows.signal()}
        fallback={<p class={[styles["text"], state.error.signal() === undefined ? undefined : styles["error"]]}>{state.error.signal() ?? STR_LOADING}</p>}
      >
        {(rows) => (
          <>
            <For each={STR_GROUPS}>{(group) => <Group group={group} rows={rows()} />}</For>
            <SaveBar state={state} />
          </>
        )}
      </Show>
    </div>
  );
}

function Group(props: { readonly group: LimitGroup; readonly rows: readonly Row[] }): JSX.Element {
  // An older API doesn't have them all yet.
  const rows = (): readonly Row[] => props.group.limits.flatMap((name) => props.rows.find(({ saved }) => saved.get().name === name) ?? []);
  return (
    <Show when={rows().length > 0}>
      <section class={styles["section"]}>
        <h2 class={styles["heading"]}>{props.group.heading}</h2>
        <Show when={props.group.about}>
          <p class={styles["text"]}>{props.group.about}</p>
        </Show>
        <ul class={styles["list"]}>
          <For each={rows()}>{(row) => <LimitRow row={row} />}</For>
        </ul>
      </section>
    </Show>
  );
}

function LimitRow(props: { readonly row: Row }): JSX.Element {
  const limit = (): AdminLimit => props.row.saved.signal();
  const text = () => STR_LIMITS[limit().name];
  const isWrong = (): boolean => typedValue(props.row) === undefined;
  return (
    <li class={styles["row"]}>
      <div>
        <span class={styles["name"]}>{text().name}</span>
        <Show when={text().about}>
          <p class={styles["about"]}>{text().about}</p>
        </Show>
      </div>
      <div class={styles["field"]}>
        <InputWrapper error={isWrong()} host={{ class: styles["input"] }}>
          <input
            id={fieldId(limit().name)}
            type="text"
            inputmode="numeric"
            aria-label={`${text().name}, ${text().unit}`}
            aria-invalid={isWrong() ? "true" : undefined}
            placeholder={limit().canBeUnlimited ? STR_NO_LIMIT : undefined}
            value={props.row.typed.signal()}
            ref={(element) => onCapture("input", () => props.row.typed.setNeq(element.value))(element)}
          />
        </InputWrapper>
        <span class={styles["unit"]}>{text().unit}</span>
        <p class={[styles["hint"], isWrong() ? styles["error"] : undefined]}>{isWrong() ? strProblem(limit()) : strHint(limit())}</p>
      </div>
    </li>
  );
}

/** At the bottom of the window while there is something to save. */
function SaveBar(props: { readonly state: LimitsState }): JSX.Element {
  const changed = (): readonly Row[] => changedRows(props.state);
  const wrong = (): readonly LimitName[] => changed().flatMap((row) => (typedValue(row) === undefined ? row.saved.signal().name : []));
  return (
    <Show when={changed().length > 0}>
      <div class={styles["bar"]} data-testid="limits.save">
        <p class={[styles["text"], props.state.error.signal() === undefined ? undefined : styles["error"]]} role="status">
          <Show when={wrong()[0]} fallback={props.state.error.signal() ?? strChanges(changed().length)}>
            {(first) => (
              <button type="button" class={styles["fix"]} ref={onCapture("click", () => document.getElementById(fieldId(first()))?.focus())}>
                {strFix(STR_LIMITS[first()].name, wrong().length - 1)}
              </button>
            )}
          </Show>
        </p>
        <ButtonRect color="blue" kind="text" disabled={props.state.isSaving.signal()} host={{ ref: onCapture("click", () => undo(props.state)) }}>
          {STR_UNDO}
        </ButtonRect>
        <ButtonRect color="blue" disabled={props.state.isSaving.signal() || wrong().length > 0} host={{ ref: onCapture("click", () => save(props.state)) }}>
          {props.state.isSaving.signal() ? STR_SAVING : STR_SAVE}
        </ButtonRect>
      </div>
    </Show>
  );
}
