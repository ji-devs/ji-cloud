// The search settings: what the server has, and the form (frontend/apps/crates/entry/admin/src/search_settings/state.rs).
// Consumers: search-settings.tsx and its sections. Cases: search-settings.test.tsx.
import type { SearchSettingsResponse } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface SearchSettingsState {
  /** As last returned by the server; null until loaded. */
  readonly loaded: Mutable<SearchSettingsResponse | null>;
  readonly loadError: Mutable<string | null>;
  /** Of a save or a reset. */
  readonly saveError: Mutable<string | null>;
  /** A request is in flight. */
  readonly saving: Mutable<boolean>;
  /** Nothing on the page changes it (PB-Q-admin-curation-63). */
  readonly enabled: Mutable<boolean>;
  /** The chosen target languages, as Google codes. */
  readonly languages: Mutable<ReadonlySet<string>>;
  /** The character budget as typed. */
  readonly charBudget: Mutable<string>;
  readonly confirmReset: Mutable<boolean>;
}

export function createSearchSettingsState(): SearchSettingsState {
  return {
    loaded: createMutable<SearchSettingsResponse | null>(null),
    loadError: createMutable<string | null>(null),
    saveError: createMutable<string | null>(null),
    saving: createMutable(false),
    enabled: createMutable(false),
    languages: createMutable<ReadonlySet<string>>(new Set()),
    charBudget: createMutable(""),
    confirmReset: createMutable(false),
  };
}
