// The Flashcards module's body functions as the editor shell and the player take them.
//
// Owns: the members the kind's strategy objects share, built from lib/module-body/flashcards
// (shared/rust/src/domain/module/body/flashcards.rs).
// Consumers: module/kinds/flashcards/edit/state.ts, module/kinds/flashcards/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { FlashcardsModuleData, CardsMode, CardsStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { flashcardsBodyExt } from "../../../lib/module-body/flashcards";

export type RawData = FlashcardsModuleData;
export type Mode = CardsMode;
export type Step = CardsStep;

/** BodyExt, BodyConvert and TryFrom<Body> of flashcards::ModuleData. */
export const flashcardsBody: BodyExt<RawData, Mode, Step> = flashcardsBodyExt;
