// The cover's body: its steps, play settings and its BodyExt. It has no modes.
//
// Copies shared/rust/src/domain/module/body/cover.rs. Used by: index.ts and module/kinds/cover.
// Legacy behavior: cover.rs:142-154 (PB-Q-cover-01): the editor's preview step is sent as "Four" and read back as "Three".
// module/kinds/cover/body.ts reads it so (tryFromBody).
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, coverBody, type CoverContent, type CoverModuleData, type CoverPlaySettings, type CoverStep } from "../../contract/index";
import { contentBodyExt, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** `impl StepExt for Step` */
export const COVER_STEPS: StepExt<CoverStep> = stepExt({ One: "Design", Two: "Content", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultCoverPlaySettings(): CoverPlaySettings {
  return { next: "Auto" };
}

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const coverBodyExt: BodyExt<CoverModuleData, null, CoverStep> = contentBodyExt<CoverContent, null, CoverStep>({
  kind: "Cover",
  modes: UNIT_MODE,
  steps: COVER_STEPS,
  asBody: coverBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Cover" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to cover!" };
  },
  newContent: (_mode, themeId) => ({
    editor_state: { step: COVER_STEPS.default, steps_completed: [] },
    base: defaultDesignBaseContent(themeId),
    audio: null,
    play_settings: defaultCoverPlaySettings(),
  }),
  themed: (content) => content.base,
});
