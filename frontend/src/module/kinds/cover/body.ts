// The Cover module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/cover
// (shared/rust/src/domain/module/body/cover.rs). A cover has no modes.
// Consumers: module/kinds/cover/edit, module/kinds/cover/play.
// Cases: body.test.ts, lib/module-body/module-body.test.ts.
import type { CoverModuleData, CoverStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { coverBodyExt } from "../../../lib/module-body/cover";

export type RawData = CoverModuleData;
export type Step = CoverStep;

/** BodyExt, BodyConvert and TryFrom<Body> of cover::ModuleData. */
export const coverBody: BodyExt<RawData, null, Step> = coverBodyExt;
