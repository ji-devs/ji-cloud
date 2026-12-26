// The body of a Custom Activity: its steps and its BodyExt. It has no modes.
//
// Copies shared/rust/src/domain/module/body/html_package.rs. Used by: module/kinds/html-package.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, htmlPackageBody, type HtmlPackageContent, type HtmlPackageModuleData, type HtmlPackageStep } from "../../contract/index";
import { contentBodyExt, defaultModuleAssist, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "./body";

/** `impl StepExt for Step` */
export const HTML_PACKAGE_STEPS: StepExt<HtmlPackageStep> = stepExt({ One: "Upload", Two: "Settings", Three: "Preview" });

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const htmlPackageBodyExt: BodyExt<HtmlPackageModuleData, null, HtmlPackageStep> = contentBodyExt<HtmlPackageContent, null, HtmlPackageStep>({
  kind: "HtmlPackage",
  modes: UNIT_MODE,
  steps: HTML_PACKAGE_STEPS,
  asBody: htmlPackageBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "HtmlPackage" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to custom activity!" };
  },
  newContent: (_mode, theme) => ({
    editor_state: { step: HTML_PACKAGE_STEPS.default, steps_completed: [] },
    theme,
    instructions: defaultModuleAssist(),
    package: null,
    upload: null,
  }),
  themed: (content) => content,
  isContentComplete: (content) => content.package !== null,
});
