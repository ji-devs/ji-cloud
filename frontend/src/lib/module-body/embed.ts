// Embed's body: its modes and steps and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/embed.rs. Used by: index.ts and module/kinds/embed.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, embedBody, type EmbedContent, type EmbedMode, type EmbedModuleData, type EmbedStep } from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent, hasEmbed } from "./design";

/** `impl ModeExt for Mode` */
export const EMBED_MODES: ModeExt<EmbedMode> = modeExt<EmbedMode>("Quiz", {
  Quiz: ["quiz", "Class quiz"],
  Worksheets: ["worksheets", "Worksheets"],
  ProjectBasedLearning: ["project-based-learning", "Project-based learning"],
  ClassProject: ["class-project", "Class project"],
  Portfolio: ["portfolio", "Digital portfolio"],
  Forms: ["forms", "Collaborative forms"],
});

/** `impl StepExt for Step` */
export const EMBED_STEPS: StepExt<EmbedStep> = stepExt({ One: "Design", Two: "Content", Three: "Settings", Four: "Preview" });

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const embedBodyExt: BodyExt<EmbedModuleData, EmbedMode, EmbedStep> = contentBodyExt<EmbedContent, EmbedMode, EmbedStep>({
  kind: "Embed",
  modes: EMBED_MODES,
  steps: EMBED_STEPS,
  asBody: embedBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Embed" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to embed!" };
  },
  newContent: (mode, themeId) => ({
    editor_state: { step: EMBED_STEPS.default, steps_completed: [] },
    mode,
    base: defaultDesignBaseContent(themeId),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: ({ base }) => hasEmbed(base.stickers),
});
