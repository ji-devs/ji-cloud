// The Embed module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/embed
// (shared/rust/src/domain/module/body/embed.rs).
// Consumers: module/kinds/embed/edit, module/kinds/embed/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { EmbedMode, EmbedModuleData, EmbedStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { embedBodyExt } from "../../../lib/module-body/embed";

export type RawData = EmbedModuleData;
export type Mode = EmbedMode;
export type Step = EmbedStep;

/** BodyExt, BodyConvert and TryFrom<Body> of embed::ModuleData. */
export const embedBody: BodyExt<RawData, Mode, Step> = embedBodyExt;
