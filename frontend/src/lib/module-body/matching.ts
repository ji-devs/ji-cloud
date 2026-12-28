// Matching's body: its default player settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/matching.rs. Used by: index.ts, the other card kinds' conversions and the kind.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, cardQuizBody, flashcardsBody, matchingBody, memoryBody, type CardsMode, type CardsStep, type MatchingModuleData, type MatchingPlayerSettings } from "../../contract/index";
import type { BodyExt } from "./body";
import { CARDS_MODES_WITHOUT_DUPLICATE, cardsBodyExt, convertCardsData } from "./cards";
import { defaultCardQuizPlayerSettings } from "./card-quiz";
import { defaultFlashcardsPlayerSettings } from "./flashcards";
import { defaultMemoryPlayerSettings } from "./memory";

/** PlayerSettings::default() */
export function defaultMatchingPlayerSettings(): MatchingPlayerSettings {
  return { n_choices: 3, swap: false, n_rounds: 1, time_limit: null };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert and TryFrom<Body> */
export const matchingBodyExt: BodyExt<MatchingModuleData, CardsMode, CardsStep> = cardsBodyExt<MatchingPlayerSettings>({
  kind: "Matching",
  chooseModeList: CARDS_MODES_WITHOUT_DUPLICATE,
  defaultPlayerSettings: defaultMatchingPlayerSettings,
  asBody: matchingBody,
  // Legacy behavior: shared/rust/src/domain/module/body/matching.rs:179 (PB-T070-card-body-error-text): the text names flashcards.
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Matching" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to flashcards!" };
  },
  convertTo: [
    ["Memory", (raw) => memoryBody(convertCardsData(raw, defaultMemoryPlayerSettings))],
    ["Flashcards", (raw) => flashcardsBody(convertCardsData(raw, defaultFlashcardsPlayerSettings))],
    ["CardQuiz", (raw) => cardQuizBody(convertCardsData(raw, defaultCardQuizPlayerSettings))],
  ],
});
