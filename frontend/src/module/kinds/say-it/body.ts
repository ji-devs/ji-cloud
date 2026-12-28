// A Say It's body functions as the editor shell and the player take them.
//
// Consumers: ./edit, ./play. Cases: lib/module-body/module-body.test.ts checks the functions.
import type { SayItModuleData, SayItStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { sayItBodyExt } from "../../../lib/module-body/say-it";

export type RawData = SayItModuleData;
export type Step = SayItStep;

export const sayItBody: BodyExt<RawData, null, Step> = sayItBodyExt;
