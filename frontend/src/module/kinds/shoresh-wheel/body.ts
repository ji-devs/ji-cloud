// The Shoresh Wheel's body functions as the editor shell and the player take them.
//
// Consumers: ./edit, ./play. Cases: lib/module-body/module-body.test.ts.
import type { ShoreshWheelMode, ShoreshWheelModuleData, ShoreshWheelStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { shoreshWheelBodyExt } from "../../../lib/module-body/shoresh-wheel";

export type RawData = ShoreshWheelModuleData;
export type Mode = ShoreshWheelMode;
export type Step = ShoreshWheelStep;

export const shoreshWheelBody: BodyExt<RawData, Mode, Step> = shoreshWheelBodyExt;
