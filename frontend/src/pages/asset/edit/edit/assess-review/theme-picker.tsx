// "Change the look": every theme, by category, with search
// (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:901-931 and
// elements/src/entry/asset/edit/assess-review/theme-picker.ts). Consumer: settings-page.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { mediaUi } from "../../../../../lib/path";
import vars from "./ai-creator.module.css";
import { activityLabel, activityModules } from "./requests";
import { applyTheme, selectTheme, type SettingsState } from "./settings";
import { THEME_CATEGORY_LABELS, themeOption, themeOptions } from "../../../../../lib/assess-review-themes";
import styles from "./theme-picker.module.css";

const STR_HEADING = "Change the look";
const STR_CLOSE = "Close";
const STR_CLOSE_ICON = "×";
const STR_KICKER = "LOOK · ALL JIGZI THEMES";
const STR_SUB = "Every theme in Jigzi, the same ones you pick from in any activity. ";
const STR_AI_PICKED = "The AI picked ";
const STR_FOR = " for ";
const STR_FULL_STOP = ".";
const STR_APPLY_TO = "Apply to ";
const STR_ONE_ACTIVITY = "One activity…";
const STR_PICK_ACTIVITY = "Pick an activity";
const STR_ALL = "All";
const STR_PICKED_BY_AI = "PICKED BY AI";
const STR_PRO = "PRO";
const STR_SELECTED = "✓";
const STR_FOOTER = "One activity different? Open it and use Design → Theme, as in any JIG.";
const STR_DONE = "Done";

function allActivities(count: number): string {
  return `All ${count} activities`;
}
function searchPlaceholder(count: number): string {
  return `Search ${count} themes`;
}

export interface ThemePickerProps {
  /** Read once. */
  readonly state: SettingsState;
}

export function ThemePicker(props: ThemePickerProps): JSX.Element {
  const { state } = props;
  const themes = themeOptions();
  // The modules the JIG has when the picker opens.
  const activities = activityModules(state.editor).map(({ id, kind }) => ({ id, label: activityLabel(kind) }));
  const [tab, setTab] = createSignal(STR_ALL);
  const [search, setSearch] = createSignal("");
  const shown = () => {
    const query = search().trim().toLowerCase();
    return themes.filter(({ category, label }) => (tab() === STR_ALL || category === tab()) && label.toLowerCase().includes(query));
  };
  const count = (category: string): number => themes.filter((theme) => theme.category === category).length;
  const aiPick = () => {
    const theme = state.data.signal()?.bank.brief.theme ?? null;
    return theme === null ? undefined : themeOption(theme);
  };
  const applyTo = () => state.applyTo.signal();
  const isForOne = () => state.isForOne.signal();
  const isUnchosen = () => isForOne() && applyTo() === null;
  const on = (isOn: boolean) => (isOn ? styles["on"] : undefined);
  return (
    <span class={[vars["vars"], styles["host"]]} data-component="ThemePicker">
      <div class={styles["panel"]} role="dialog" aria-label={STR_HEADING}>
        <div>
          <button form="" class={styles["close"]} aria-label={STR_CLOSE} onClick={() => state.picker.set(false)}>
            {STR_CLOSE_ICON}
          </button>
          <div class={styles["kicker"]}>{STR_KICKER}</div>
          <h1>{STR_HEADING}</h1>
          <div class={styles["sub"]}>
            {STR_SUB}
            <Show when={aiPick()}>
              {(theme) => (
                <>
                  {STR_AI_PICKED}
                  <strong>{theme().label}</strong>
                  {STR_FOR}
                  <span dir="auto">{state.data.signal()?.settings.topic}</span>
                  {STR_FULL_STOP}
                </>
              )}
            </Show>
          </div>
        </div>
        <div class={styles["bar"]}>
          <div class={styles["apply"]}>
            {STR_APPLY_TO}
            <span class={styles["seg"]}>
              <button
                form=""
                class={on(!isForOne())}
                onClick={() => {
                  state.isForOne.set(false);
                  state.applyTo.set(null);
                }}
              >
                {allActivities(activities.length)}
              </button>
              <button form="" class={on(isForOne())} onClick={() => state.isForOne.set(true)}>
                {STR_ONE_ACTIVITY}
              </button>
            </span>
            <Show when={isForOne()}>
              <select data-shadow form="" onChange={(event) => state.applyTo.set(event.currentTarget.value)}>
                <option value="" selected={applyTo() === null} disabled>
                  {STR_PICK_ACTIVITY}
                </option>
                <For each={activities}>
                  {({ id, label }) => (
                    <option value={id} selected={id === applyTo()}>
                      {label}
                    </option>
                  )}
                </For>
              </select>
            </Show>
          </div>
          <input
            data-shadow
            form=""
            type="search"
            placeholder={searchPlaceholder(themes.length)}
            value={search()}
            onInput={(event) => setSearch(event.currentTarget.value)}
          />
        </div>
        <div class={styles["tabs"]}>
          <button form="" class={on(tab() === STR_ALL)} onClick={() => setTab(STR_ALL)}>
            {`${STR_ALL} ${themes.length}`}
          </button>
          <For each={THEME_CATEGORY_LABELS}>
            {(category) => (
              <button form="" class={on(tab() === category)} onClick={() => setTab(category)}>
                {`${category} ${count(category)}`}
              </button>
            )}
          </For>
        </div>
        <div data-shadow class={styles["grid"]}>
          <For each={shown()}>
            {(theme) => {
              const selected = () => state.picked.signal() === theme.themeId;
              return (
                <button form="" class={[styles["theme"], selected() ? styles["selected"] : undefined]} onClick={() => selectTheme(state, theme.themeId)}>
                  <img data-shadow loading="lazy" src={mediaUi(`theme/${theme.id}/bg.jpg`)} alt="" />
                  <Show when={aiPick()?.themeId === theme.themeId}>
                    <span class={styles["ai"]}>{STR_PICKED_BY_AI}</span>
                  </Show>
                  <Show when={theme.premium}>
                    <span class={styles["pro"]}>{STR_PRO}</span>
                  </Show>
                  <Show when={selected()}>
                    <span class={styles["check"]}>{STR_SELECTED}</span>
                  </Show>
                  <div class={styles["label"]}>{theme.label}</div>
                </button>
              );
            }}
          </For>
        </div>
        <footer>
          <span>{state.error.signal() === "" ? STR_FOOTER : state.error.signal()}</span>
          <button form="" class={styles["done"]} disabled={state.busy.signal() || isUnchosen()} title={isUnchosen() ? STR_PICK_ACTIVITY : undefined} onClick={() => void applyTheme(state)}>
            {STR_DONE}
          </button>
        </footer>
      </div>
    </span>
  );
}
