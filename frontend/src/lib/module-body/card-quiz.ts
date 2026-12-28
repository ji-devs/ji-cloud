// The quiz game's body: its default player settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/card_quiz.rs. Used by: index.ts, the other card kinds' conversions and the kind.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, cardQuizBody, flashcardsBody, matchingBody, memoryBody, type CardsMode, type CardsStep, type CardQuizModuleData, type CardQuizPlayerSettings } from "../../contract/index";
import type { BodyExt } from "./body";
import { cardsBodyExt, convertCardsData } from "./cards";
import { defaultFlashcardsPlayerSettings } from "./flashcards";
import { defaultMatchingPlayerSettings } from "./matching";
import { defaultMemoryPlayerSettings } from "./memory";

/** PlayerSettings::default() */
export function defaultCardQuizPlayerSettings(): CardQuizPlayerSettings {
  return { n_choices: 3, swap: false, n_rounds: 3, time_limit: null };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert and TryFrom<Body> */
export const cardQuizBodyExt: BodyExt<CardQuizModuleData, CardsMode, CardsStep> = cardsBodyExt<CardQuizPlayerSettings>({
  kind: "CardQuiz",
  defaultPlayerSettings: defaultCardQuizPlayerSettings,
  asBody: cardQuizBody,
  // Legacy behavior: shared/rust/src/domain/module/body/card_quiz.rs:173 (PB-T070-card-body-error-text): the text names flashcards.
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "CardQuiz" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to flashcards!" };
  },
  convertTo: [
    ["Memory", (raw) => memoryBody(convertCardsData(raw, defaultMemoryPlayerSettings))],
    ["Matching", (raw) => matchingBody(convertCardsData(raw, defaultMatchingPlayerSettings))],
    ["Flashcards", (raw) => flashcardsBody(convertCardsData(raw, defaultFlashcardsPlayerSettings))],
  ],
});
