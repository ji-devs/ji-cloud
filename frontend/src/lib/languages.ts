// The languages a user can pick (frontend/apps/crates/utils/src/languages.rs).
//
// Owns: the lists and the English names. Consumers: search filters, publish forms, players, the user pages, admin.
// Cases: languages.test.ts.

export interface Language {
  readonly code: string;
  readonly displayName: string;
}

export const JIG_LANGUAGES: readonly Language[] = [
  { code: "en", displayName: "English" },
  { code: "he", displayName: "Hebrew" },
  { code: "es", displayName: "Spanish" },
  { code: "pt", displayName: "Portuguese" },
  { code: "ru", displayName: "Russian" },
  { code: "fr", displayName: "French" },
  { code: "nl", displayName: "Dutch" },
  { code: "sv", displayName: "Swedish" },
  { code: "ar", displayName: "Arabic" },
  { code: "de", displayName: "German" },
  { code: "hu", displayName: "Hungarian" },
  { code: "it", displayName: "Italian" },
  { code: "yi", displayName: "Yiddish" },
];

export const EMAIL_LANGUAGES: readonly Language[] = JIG_LANGUAGES.slice(0, 2);

/** Language::code_to_display_name; "?" for a code that is not in the list. */
export function codeToDisplayName(code: string): string {
  return JIG_LANGUAGES.find((language) => language.code === code)?.displayName ?? "?";
}
