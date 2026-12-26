// A Custom Activity's body functions as the editor shell and the player take them.
//
// Consumers: ./edit, ./play. Cases: lib/module-body/module-body.test.ts checks the functions.
import type { HtmlPackageModuleData, HtmlPackageStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { htmlPackageBodyExt } from "../../../lib/module-body/html-package";

export type RawData = HtmlPackageModuleData;
export type Step = HtmlPackageStep;

export const htmlPackageBody: BodyExt<RawData, null, Step> = htmlPackageBodyExt;
