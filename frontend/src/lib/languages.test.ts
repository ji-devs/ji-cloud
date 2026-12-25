import { expect, it } from "vitest";
import { codeToDisplayName, EMAIL_LANGUAGES, JIG_LANGUAGES } from "./languages";

it("the lists in the old order", () => {
  expect(JIG_LANGUAGES.map(({ code }) => code)).toEqual(["en", "he", "es", "pt", "ru", "fr", "nl", "sv", "ar", "de", "hu", "it", "yi"]);
  expect(EMAIL_LANGUAGES.map(({ code }) => code)).toEqual(["en", "he"]);
});

it("names a code; an unknown one is a question mark (PB-Q-user-account-28)", () => {
  expect(codeToDisplayName("yi")).toBe("Yiddish");
  expect(codeToDisplayName("xx")).toBe("?");
});
