// The Matching module's body functions as the editor shell and the player take them.
//
// Owns: the members the kind's strategy objects share, built from lib/module-body/matching
// (shared/rust/src/domain/module/body/matching.rs).
// Consumers: module/kinds/matching/edit, module/kinds/matching/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { CardsMode, CardsStep, MatchingModuleData } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { matchingBodyExt } from "../../../lib/module-body/matching";

export type RawData = MatchingModuleData;
export type Mode = CardsMode;
export type Step = CardsStep;

/** BodyExt, BodyConvert and TryFrom<Body> of matching::ModuleData. */
export const matchingBody: BodyExt<RawData, Mode, Step> = matchingBodyExt;
