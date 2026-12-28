// The Talking Poster module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/poster
// (shared/rust/src/domain/module/body/poster.rs).
// Consumers: module/kinds/poster/edit, module/kinds/poster/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { PosterModuleData, PosterMode, PosterStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { posterBodyExt } from "../../../lib/module-body/poster";

export type RawData = PosterModuleData;
export type Mode = PosterMode;
export type Step = PosterStep;

/** BodyExt, BodyConvert and TryFrom<Body> of poster::ModuleData. */
export const posterBody: BodyExt<RawData, Mode, Step> = posterBodyExt;
