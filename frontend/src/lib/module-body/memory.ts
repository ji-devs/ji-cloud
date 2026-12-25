// The Memory game's body: its default player settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/memory.rs. Used by: module/kinds/memory/body.ts, index.ts, the asset editor.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, cardQuizBody, flashcardsBody, matchingBody, memoryBody, type CardsMode, type CardsStep, type MemoryModuleData, type MemoryPlayerSettings } from "../../contract/index";
import type { BodyExt } from "./body";
import { defaultCardQuizPlayerSettings } from "./card-quiz";
import { cardsBodyExt, convertCardsData } from "./cards";
import { defaultFlashcardsPlayerSettings } from "./flashcards";
import { defaultMatchingPlayerSettings } from "./matching";

/** PlayerSettings::default() */
export function defaultMemoryPlayerSettings(): MemoryPlayerSettings {
  return { time_limit: null, pairs_to_display: null };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert and TryFrom<Body> */
export const memoryBodyExt: BodyExt<MemoryModuleData, CardsMode, CardsStep> = cardsBodyExt<MemoryPlayerSettings>({
  kind: "Memory",
  defaultPlayerSettings: defaultMemoryPlayerSettings,
  asBody: memoryBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Memory" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to memory game!" };
  },
  convertTo: [
    ["Matching", (raw) => matchingBody(convertCardsData(raw, defaultMatchingPlayerSettings))],
    ["Flashcards", (raw) => flashcardsBody(convertCardsData(raw, defaultFlashcardsPlayerSettings))],
    ["CardQuiz", (raw) => cardQuizBody(convertCardsData(raw, defaultCardQuizPlayerSettings))],
  ],
});
