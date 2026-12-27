// The Alef-Bet Wheel's body functions as the editor shell and the player take them.
//
// Consumers: ./edit, ./play. Cases: lib/module-body/module-body.test.ts.
import type { AlefBetWheelMode, AlefBetWheelModuleData, AlefBetWheelStep } from "../../../contract/index";
import { alefBetWheelBodyExt } from "../../../lib/module-body/alef-bet-wheel";
import type { BodyExt } from "../../../lib/module-body/body";

export type RawData = AlefBetWheelModuleData;
export type Mode = AlefBetWheelMode;
export type Step = AlefBetWheelStep;

export const alefBetWheelBody: BodyExt<RawData, Mode, Step> = alefBetWheelBodyExt;
