// The Card Quiz module's body functions as the editor shell and the player take them.
//
// Owns: the members the kind's strategy objects share, built from lib/module-body/card-quiz
// (shared/rust/src/domain/module/body/card_quiz.rs).
// Consumers: module/kinds/card-quiz/edit/state.ts, module/kinds/card-quiz/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { CardQuizModuleData, CardsMode, CardsStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { cardQuizBodyExt } from "../../../lib/module-body/card-quiz";

export type RawData = CardQuizModuleData;
export type Mode = CardsMode;
export type Step = CardsStep;

/** BodyExt, BodyConvert and TryFrom<Body> of card_quiz::ModuleData. */
export const cardQuizBody: BodyExt<RawData, Mode, Step> = cardQuizBodyExt;
