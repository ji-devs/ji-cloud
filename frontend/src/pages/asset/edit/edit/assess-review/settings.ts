// The settings page of an Assess & Review JIG and its theme picker
// (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:741-931).
//
// Consumers: settings-page.tsx, theme-picker.tsx. Cases: assess-review.test.ts.
import type { JigId, ModuleId, QuestionBankResponse, ThemeId } from "../../../../../contract/index";
import { deal, fixedSeed } from "../../../../../lib/assess-review";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { canUseTheme } from "../../../../../lib/paywall";
import { themePremium } from "../../../../../lib/themes";
import { dialogImageTheme } from "../../../../../ui/paywall-dialog/paywall-dialog";
import { goToRouteJig } from "../actions";
import type { AssetEditState } from "../state";
import { error as toastError, success } from "../../../../../ui/toasts/toasts";
import { activityLabel, activityModules, fetchBank, refreshEditor, shortLabel, saveFailedText } from "./requests";

// The line breaks and the indent are the old text's: the dialog shows an empty line for the first and the last.
const STR_PREMIUM_THEMES = `
                Looking to access our premium themes and images?
                Upgrade now for UNLIMITED premium assets.
            `;

const STR_LOOK_FAILED = "The look couldn't be changed. Check your connection and try again.";

function lookChanged(activity: string): string {
  return `The look of ${activity} has changed.`;
}

export interface SettingsState {
  readonly editor: AssetEditState;
  readonly data: Mutable<QuestionBankResponse | null>;
  /** The settings could not be loaded. */
  readonly isLoadFailed: Mutable<boolean>;
  readonly reshuffle: Mutable<boolean>;
  /** The switch waits for the answer to its last change. */
  readonly isReshuffleBusy: Mutable<boolean>;
  /** Whether the theme picker shows. */
  readonly picker: Mutable<boolean>;
  /** Counts the openings of the picker. */
  opening: number;
  readonly picked: Mutable<ThemeId>;
  /** "One activity…" is chosen; `applyTo` says which one, once it is picked. */
  readonly isForOne: Mutable<boolean>;
  readonly applyTo: Mutable<ModuleId | null>;
  readonly busy: Mutable<boolean>;
  readonly error: Mutable<string>;
}

export function createSettings(editor: AssetEditState): SettingsState {
  return {
    editor,
    data: createMutable<QuestionBankResponse | null>(null),
    isLoadFailed: createMutable(false),
    reshuffle: createMutable(true),
    isReshuffleBusy: createMutable(false),
    picker: createMutable(false),
    opening: 0,
    picked: createMutable(editor.jig.theme.get()),
    isForOne: createMutable(false),
    applyTo: createMutable<ModuleId | null>(null),
    busy: createMutable(false),
    error: createMutable(""),
  };
}

export async function loadSettings(state: SettingsState): Promise<void> {
  state.isLoadFailed.set(false);
  const data = await fetchBank(state.editor);
  if (data === undefined) {
    state.isLoadFailed.set(!state.editor.aiUnfinished.get());
    return;
  }
  state.reshuffle.set(data.settings.reshuffle_every_play);
  state.data.set(data);
}

/** toggle_reshuffle: shown at once, and back when the request fails. */
export async function toggleReshuffle(state: SettingsState): Promise<void> {
  const { deps, jigId, jig } = state.editor;
  const value = !state.reshuffle.get();
  state.reshuffle.set(value);
  state.isReshuffleBusy.set(true);
  const { result, status } = await deps.client.withAuthStatus("ai_creator.AssessReviewUpdate", { jig_id: jigId }, { reshuffle_every_play: value });
  state.isReshuffleBusy.set(false);
  if (result.ok) {
    state.reshuffle.set(result.value.reshuffle_every_play);
    // The bar over the preview says it too.
    jig.assessReview.update((settings) => settings && { ...settings, reshuffle_every_play: value });
  } else {
    state.reshuffle.set(!value);
    toastError(saveFailedText(status));
  }
}

export function openFirstActivity(state: SettingsState): void {
  const [module] = activityModules(state.editor);
  if (module !== undefined) goToRouteJig(state.editor, { Module: module.id });
}

export function openPicker(state: SettingsState): void {
  state.picked.set(state.editor.jig.theme.get());
  state.applyTo.set(null);
  state.isForOne.set(false);
  state.error.set("");
  state.opening += 1;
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

/** done: the picker closes once the editor has the new theme, unless it was closed and opened again meanwhile. */
export async function applyTheme(state: SettingsState): Promise<void> {
  const { editor, opening } = state;
  const theme = state.picked.get();
  const target = state.applyTo.get();
  if (target === null && state.isForOne.get()) return;
  const moduleIds = target === null ? null : [target];
  const isStillOpen = (): boolean => state.picker.get() && state.opening === opening;
  state.error.set("");
  state.busy.set(true);
  const { result } = await editor.deps.client.withAuthStatus(
    "ai_creator.AssessReviewTheme",
    { jig_id: editor.jigId },
    { theme, module_ids: moduleIds },
  );
  state.busy.set(false);
  if (!result.ok) {
    if (isStillOpen()) state.error.set(STR_LOOK_FAILED);
    else toastError(STR_LOOK_FAILED);
    return;
  }
  await refreshEditor(editor, editor.jig.modules.get().filter(({ id }) => moduleIds === null || moduleIds.includes(id)));
  if (isStillOpen()) state.picker.set(false);
  // The settings show the look of the JIG, which this has not changed.
  const module = activityModules(editor).find(({ id }) => id === target);
  if (module !== undefined) success(lookChanged(activityLabel(module.kind)));
}

// ---------- what the page shows ----------

export interface ExampleActivity {
  readonly label: string;
  /** The numbers of the questions dealt to it. */
  readonly questions: readonly number[];
}

/** plays: where the questions land in two plays, or in every play when they are not reshuffled. */
export function examplePlays(data: QuestionBankResponse | null, jigId: JigId, isReshuffled: boolean): readonly (readonly ExampleActivity[])[] {
  if (data === null) return [];
  const { questions } = data.bank;
  const numberOf = (id: string): number => questions.findIndex((question) => question.id === id) + 1;
  return (isReshuffled ? [1, 2] : [fixedSeed(jigId)]).map((seed) =>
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
