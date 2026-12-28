// A Dig Site's body functions as the editor shell and the player take them.
//
// Consumers: ./edit, ./play. Cases: lib/module-body/module-body.test.ts checks the functions.
import type { DigSiteModuleData, DigSiteStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { digSiteBodyExt } from "../../../lib/module-body/dig-site";

export type RawData = DigSiteModuleData;
export type Step = DigSiteStep;

export const digSiteBody: BodyExt<RawData, null, Step> = digSiteBodyExt;
