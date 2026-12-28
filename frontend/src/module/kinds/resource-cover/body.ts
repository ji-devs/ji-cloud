// The Resource Cover module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/resource-cover
// (shared/rust/src/domain/module/body/resource_cover.rs).
// Consumers: module/kinds/resource-cover/edit, module/kinds/resource-cover/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { ResourceCoverModuleData, ResourceCoverStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { resourceCoverBodyExt } from "../../../lib/module-body/resource-cover";

export type RawData = ResourceCoverModuleData;
/** The kind has no modes. */
export type Mode = null;
export type Step = ResourceCoverStep;

/** BodyExt, BodyConvert and TryFrom<Body> of resource_cover::ModuleData. */
export const resourceCoverBody: BodyExt<RawData, Mode, Step> = resourceCoverBodyExt;
