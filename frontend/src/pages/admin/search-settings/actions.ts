// Loading, saving and resetting the search settings
// (frontend/apps/crates/entry/admin/src/search_settings/actions.rs).
// Consumers: search-settings.tsx and its sections. Cases: search-settings.test.tsx.
import type { Result, SearchSettingsResponse, UpdateSearchSettingsRequest } from "../../../contract/index";
import { createAsyncLoader, type LoaderTask } from "../../../lib/async-loader";
import { fetchErrorMessage, notice, success } from "../../../ui/toasts/toasts";
import { isSettings, whole } from "../whole-answer";
import { orderedLanguages, parseCharBudget } from "./numbers";
import type { SearchSettingsState } from "./state";

const STR_LOAD_FAILED = "Couldn't load the search settings: ";
const STR_SAVE_FAILED = "Couldn't save the search settings: ";
const STR_RESET_FAILED = "Couldn't reset the characters used: ";
const STR_NOT_LOADED = "The settings haven't loaded yet.";
const STR_NOTHING_TO_SAVE = "Nothing to save";
const STR_SAVED = "Search settings saved";
const STR_RESET_DONE = "Characters used reset to zero";

/** spawn_local: a task that nothing replaces or cancels. */
function spawn(task: LoaderTask): void {
  createAsyncLoader().load(task);
}

export function load(state: SearchSettingsState): void {
  spawn(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.GetSearchSettings", {})), isSettings);
    if (answer.ok) {
      state.loadError.set(null);
      applyResponse(state, answer.value);
    } else {
      state.loadError.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
    }
  });
}

interface Form {
  readonly enabled: boolean;
  readonly languages: ReadonlySet<string>;
  readonly charBudget: string;
}

const formOf = (state: SearchSettingsState): Form => ({ enabled: state.enabled.get(), languages: state.languages.get(), charBudget: state.charBudget.get() });

/** Shows `settings` as saved. What was changed in the form since it was `sent` stays. */
function applyResponse(state: SearchSettingsState, settings: SearchSettingsResponse, sent: Form = formOf(state)): void {
  if (state.enabled.get() === sent.enabled) state.enabled.set(settings.contentTranslationEnabled);
  if (state.languages.get() === sent.languages) state.languages.set(new Set(settings.contentTranslationLanguages));
  if (state.charBudget.get() === sent.charBudget) state.charBudget.set(String(settings.contentTranslationCharBudget));
  state.loaded.set(settings);
}

/** The fields that differ from the saved settings, null when none does. */
function changes(state: SearchSettingsState): Result<UpdateSearchSettingsRequest | null, string> {
  const loaded = state.loaded.get();
  if (loaded === null) return { ok: false, error: STR_NOT_LOADED };
  const request: UpdateSearchSettingsRequest = {};
  const enabled = state.enabled.get();
  if (enabled !== loaded.contentTranslationEnabled) request.contentTranslationEnabled = enabled;
  const languages = state.languages.get();
  const saved = new Set(loaded.contentTranslationLanguages);
  if (languages.size !== saved.size || [...languages].some((code) => !saved.has(code))) request.contentTranslationLanguages = orderedLanguages(languages);
  const budget = parseCharBudget(state.charBudget.get());
  if (!budget.ok) return budget;
  if (budget.value !== loaded.contentTranslationCharBudget) request.contentTranslationCharBudget = budget.value;
  return { ok: true, value: Object.keys(request).length === 0 ? null : request };
}

/** Also for a budget that can't be saved as it is typed. */
export function hasChanges(state: SearchSettingsState): boolean {
  if (state.loaded.get() === null) return false;
  const changed = changes(state);
  return !changed.ok || changed.value !== null;
}

export function save(state: SearchSettingsState): void {
  if (state.saving.get()) return;
  const changed = changes(state);
  if (!changed.ok) {
    state.saveError.set(changed.error);
    return;
  }
  const request = changed.value;
  if (request === null) {
    state.saveError.set(null);
    notice(STR_NOTHING_TO_SAVE);
    return;
  }
  state.saving.set(true);
  state.saveError.set(null);
  const sent = formOf(state);
  spawn(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.UpdateSearchSettings", {}, request)), isSettings);
    if (answer.ok) {
      applyResponse(state, answer.value, sent);
      success(STR_SAVED);
    } else {
      state.saveError.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
    }
    state.saving.set(false);
  });
}

/** Zeroes the count of characters sent, at once. Unsaved changes in the form stay. */
export function resetCharsUsed(state: SearchSettingsState): void {
  if (state.saving.get()) return;
  state.saving.set(true);
  state.saveError.set(null);
  spawn(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.UpdateSearchSettings", {}, { resetCharsUsed: true })), isSettings);
    if (answer.ok) {
      state.loaded.set(answer.value);
      success(STR_RESET_DONE);
    } else {
      state.saveError.set(STR_RESET_FAILED + fetchErrorMessage(answer.error));
    }
    state.saving.set(false);
  });
}
