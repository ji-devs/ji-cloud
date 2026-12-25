// The settings page of an Assess & Review JIG and its theme picker
// (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:741-931).
//
// Consumers: settings-page.tsx, theme-picker.tsx. Cases: assess-review.test.ts.
import type { ModuleId, QuestionBankResponse, ThemeId } from "../../../../../contract/index";
import { deal } from "../../../../../lib/assess-review";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { canUseTheme } from "../../../../../lib/paywall";
import { themePremium } from "../../../../../lib/themes";
import { dialogImageTheme } from "../../../../../ui/paywall-dialog/paywall-dialog";
import { goToRouteJig } from "../actions";
import type { AssetEditState } from "../state";
import { activityLabel, activityModules, fetchBank, refreshEditor, shortLabel, STR_UNAVAILABLE } from "./requests";

// The line breaks and the indent are the old text's: the dialog shows an empty line for the first and the last.
const STR_PREMIUM_THEMES = `
                Looking to access our premium themes and images?
                Upgrade now for UNLIMITED premium assets.
            `;

export interface SettingsState {
  readonly editor: AssetEditState;
  readonly data: Mutable<QuestionBankResponse | null>;
  readonly reshuffle: Mutable<boolean>;
  /** Whether the theme picker shows. */
  readonly picker: Mutable<boolean>;
  readonly picked: Mutable<ThemeId>;
  /** The one activity that the theme is for; null for all of them. */
  readonly applyTo: Mutable<ModuleId | null>;
  readonly busy: Mutable<boolean>;
  readonly error: Mutable<string>;
}

export function createSettings(editor: AssetEditState, picker: boolean): SettingsState {
  return {
    editor,
    data: createMutable<QuestionBankResponse | null>(null),
    reshuffle: createMutable(true),
    picker: createMutable(picker),
    picked: createMutable(editor.jig.theme.get()),
    applyTo: createMutable<ModuleId | null>(null),
    busy: createMutable(false),
    error: createMutable(""),
  };
}

export async function loadSettings(state: SettingsState): Promise<void> {
  const data = await fetchBank(state.editor);
  if (data === undefined) return;
  state.reshuffle.set(data.settings.reshuffle_every_play);
  state.data.set(data);
}

/** toggle_reshuffle: shown at once, and back when the request fails. */
export async function toggleReshuffle(state: SettingsState): Promise<void> {
  const { deps, jigId } = state.editor;
  const value = !state.reshuffle.get();
  state.reshuffle.set(value);
  const { result } = await deps.client.withAuthStatus("ai_creator.AssessReviewUpdate", { jig_id: jigId }, { reshuffle_every_play: value });
  state.reshuffle.set(result.ok ? result.value.reshuffle_every_play : !value);
}

export function openFirstActivity(state: SettingsState): void {
  const [module] = activityModules(state.editor);
  if (module !== undefined) goToRouteJig(state.editor, { Module: module.id });
}

export function openPicker(state: SettingsState): void {
  state.picked.set(state.editor.jig.theme.get());
  state.picker.set(true);
}

/** select_theme: a Pro theme the JIG already has stays; choosing another one follows the plan. */
export function selectTheme(state: SettingsState, theme: ThemeId): void {
  if (themePremium(theme) && theme !== state.editor.jig.theme.get() && !canUseTheme(true)) {
    dialogImageTheme(STR_PREMIUM_THEMES);
    return;
  }
  state.picked.set(theme);
}

/** done: the picker closes once the editor has the new theme. */
export async function applyTheme(state: SettingsState): Promise<void> {
  const { editor } = state;
  const theme = state.picked.get();
  const target = state.applyTo.get();
  const moduleIds = target === null ? null : [target];
  state.busy.set(true);
  const { result } = await editor.deps.client.withAuthStatus(
    "ai_creator.AssessReviewTheme",
    { jig_id: editor.jigId },
    { theme, module_ids: moduleIds },
  );
  state.busy.set(false);
  state.error.set(result.ok ? "" : STR_UNAVAILABLE);
  if (!result.ok) return;
  await refreshEditor(editor, editor.jig.modules.get().filter(({ id }) => moduleIds === null || moduleIds.includes(id)));
  state.picker.set(false);
}

// ---------- what the page shows ----------

export interface ExampleActivity {
  readonly label: string;
  /** The numbers of the questions dealt to it. */
  readonly questions: readonly number[];
}

/** plays: where the questions land in two plays. */
export function examplePlays(data: QuestionBankResponse | null): readonly (readonly ExampleActivity[])[] {
  if (data === null) return [];
  const { questions } = data.bank;
  const numberOf = (id: string): number => questions.findIndex((question) => question.id === id) + 1;
  return [1, 2].map((seed) =>
    deal(questions, data.activities, seed).map((entry, at) => {
      const kind = data.activities[at]?.kind;
      return { label: kind === undefined ? "" : activityLabel(kind), questions: entry.question_ids.map(numberOf) };
    }),
  );
}

/** At most three of an activity's numbers; the highlighted one takes the last place when it is further on. */
export function shownQuestions(questions: readonly number[], highlight: number): readonly number[] {
  const first = questions.slice(0, 3);
  return questions.includes(highlight) && !first.includes(highlight) ? [...first.slice(0, 2), highlight] : first;
}

export function perPlaySummary(data: QuestionBankResponse | null): string {
  return (data?.activities ?? []).map((activity) => `${activity.questions_per_play} ${shortLabel(activity.kind)}`).join(" · ");
}
