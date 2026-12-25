// The Memory module's body functions as the editor shell and the player take them.
//
// Owns: the members the kind's strategy objects share, built from lib/module-body/memory
// (shared/rust/src/domain/module/body/memory.rs).
// Consumers: module/kinds/memory/edit/state.ts, module/kinds/memory/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { CardsMode, CardsStep, MemoryModuleData } from "../../../contract/index";
import { memoryBodyExt } from "../../../lib/module-body/memory";
import type { BodyExt } from "../../../lib/module-body/body";

export type RawData = MemoryModuleData;
export type Mode = CardsMode;
export type Step = CardsStep;

/** BodyExt, BodyConvert and TryFrom<Body> of memory::ModuleData. */
export const memoryBody: BodyExt<RawData, Mode, Step> = memoryBodyExt;
