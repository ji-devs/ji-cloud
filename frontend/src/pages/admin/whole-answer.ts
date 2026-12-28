// Compatibility: a 200 without the fields of its type is an error like any other (serde, utils/src/fetch.rs). The client
// trusts the body, so the pages that draw such an answer ask here first. Only the fields a page cannot do without are looked at.
//
// Consumers: images/meta (the AI copies), limits, search-settings, visibility.
// Cases: limits.test.tsx, search-settings.test.tsx, ai-edit.test.tsx, meta.test.tsx, visibility.test.tsx.
import type { AdminLimitsResponse, AdminVisibilityResponse, ImageAiSession, ImageAiSessionListResponse, Result, SearchSettingsResponse } from "../../contract/index";

const UNREADABLE = { ok: false, error: { kind: "Parse" } } as const;

/** The answer, or the error of one that cannot be read when its value is not whole. */
export function whole<T, E>(answer: Result<T, E>, isWhole: (value: T) => boolean): Result<T, E | (typeof UNREADABLE)["error"]> {
  return answer.ok && (answer.value === null || !isWhole(answer.value)) ? UNREADABLE : answer;
}

/** The answer to what makes something new. */
export const hasId = ({ id }: { readonly id?: string }): boolean => typeof id === "string";

export const isSession = ({ runs, variations }: Partial<ImageAiSession>): boolean => Array.isArray(runs) && Array.isArray(variations);

export const isSessionList = ({ sessions, derived_images }: Partial<ImageAiSessionListResponse>): boolean => Array.isArray(sessions) && Array.isArray(derived_images);

export const isSettings = ({ contentTranslationLanguages, estimate }: Partial<SearchSettingsResponse>): boolean => Array.isArray(contentTranslationLanguages) && estimate !== undefined;

export const isVisibility = ({ items }: Partial<AdminVisibilityResponse>): boolean => Array.isArray(items);

export const isLimits = ({ limits }: Partial<AdminLimitsResponse>): boolean => Array.isArray(limits);
