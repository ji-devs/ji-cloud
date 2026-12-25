// Flashcards' body: its default player settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/flashcards.rs. Used by: index.ts, the other card kinds' conversions and the kind.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, cardQuizBody, flashcardsBody, matchingBody, memoryBody, type CardsMode, type CardsStep, type FlashcardsModuleData, type FlashcardsPlayerSettings } from "../../contract/index";
import type { BodyExt } from "./body";
import { CARDS_MODES_WITHOUT_DUPLICATE, cardsBodyExt, convertCardsData } from "./cards";
import { defaultCardQuizPlayerSettings } from "./card-quiz";
import { defaultMatchingPlayerSettings } from "./matching";
import { defaultMemoryPlayerSettings } from "./memory";

/** PlayerSettings::default() */
export function defaultFlashcardsPlayerSettings(): FlashcardsPlayerSettings {
  return { display_mode: "Double", view_pairs: null, swap: false };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert and TryFrom<Body> */
export const flashcardsBodyExt: BodyExt<FlashcardsModuleData, CardsMode, CardsStep> = cardsBodyExt<FlashcardsPlayerSettings>({
  kind: "Flashcards",
  chooseModeList: CARDS_MODES_WITHOUT_DUPLICATE,
  defaultPlayerSettings: defaultFlashcardsPlayerSettings,
  asBody: flashcardsBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Flashcards" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to flashcards!" };
  },
  convertTo: [
    ["Memory", (raw) => memoryBody(convertCardsData(raw, defaultMemoryPlayerSettings))],
    ["Matching", (raw) => matchingBody(convertCardsData(raw, defaultMatchingPlayerSettings))],
    ["CardQuiz", (raw) => cardQuizBody(convertCardsData(raw, defaultCardQuizPlayerSettings))],
  ],
});
