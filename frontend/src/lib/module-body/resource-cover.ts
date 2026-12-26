// The resource cover's body: its steps, its default (the only kind whose default has content) and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/resource_cover.rs. Used by: index.ts and module/kinds/resource-cover.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, resourceCoverBody, type ResourceCoverContent, type ResourceCoverModuleData, type ResourceCoverStep, type ThemeId } from "../../contract/index";
import { contentBodyExt, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** `impl StepExt for Step` */
export const RESOURCE_COVER_STEPS: StepExt<ResourceCoverStep> = stepExt({ One: "Design", Two: "Content", Three: "Preview" });

/** Content::default() */
export function defaultResourceCoverContent(themeId?: ThemeId): ResourceCoverContent {
  return { editor_state: { step: RESOURCE_COVER_STEPS.default, steps_completed: [] }, base: defaultDesignBaseContent(themeId) };
}

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const resourceCoverBodyExt: BodyExt<ResourceCoverModuleData, null, ResourceCoverStep> = contentBodyExt<ResourceCoverContent, null, ResourceCoverStep>({
  kind: "ResourceCover",
  modes: UNIT_MODE,
  steps: RESOURCE_COVER_STEPS,
  asBody: resourceCoverBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "ResourceCover" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to resource cover!" };
  },
  newContent: (_mode, themeId) => defaultResourceCoverContent(themeId),
  themed: (content) => content.base,
});
