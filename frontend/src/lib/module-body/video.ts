// Video's body: its modes and steps and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/video.rs. Used by: index.ts and module/kinds/video.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, videoBody, type VideoContent, type VideoMode, type VideoModuleData, type VideoStep } from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent, hasEmbed } from "./design";

/** `impl ModeExt for Mode` */
export const VIDEO_MODES: ModeExt<VideoMode> = modeExt<VideoMode>("Introduction", {
  Introduction: ["introduction", "Introduce Your Topic"],
  Story: ["story", "Tell a Story"],
  Song: ["song", "Play a Song"],
  Howto: ["howto", "How to"],
});

/** `impl StepExt for Step` */
export const VIDEO_STEPS: StepExt<VideoStep> = stepExt({ One: "Design", Two: "Content", Three: "Settings", Four: "Preview" });

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const videoBodyExt: BodyExt<VideoModuleData, VideoMode, VideoStep> = contentBodyExt<VideoContent, VideoMode, VideoStep>({
  kind: "Video",
  modes: VIDEO_MODES,
  steps: VIDEO_STEPS,
  asBody: videoBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Video" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to video!" };
  },
  newContent: (mode, themeId) => ({
    editor_state: { step: VIDEO_STEPS.default, steps_completed: [] },
    mode,
    base: defaultDesignBaseContent(themeId),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: ({ base }) => hasEmbed(base.stickers),
});
