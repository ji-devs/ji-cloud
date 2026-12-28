// Talking Poster's body: its modes and steps, play settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/poster.rs. Used by: index.ts and module/kinds/poster.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, posterBody, type PosterContent, type PosterMode, type PosterModuleData, type PosterPlaySettings, type PosterStep } from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** `impl ModeExt for Mode` */
export const POSTER_MODES: ModeExt<PosterMode> = modeExt<PosterMode>("Poster", {
  Printables: ["printables", "Printables"],
  TalkingPictures: ["talking-pictures", "Talking Picture"],
  TeachAWord: ["teach-a-word", "Teach a Word"],
  StoryTime: ["story-time", "Storytime"],
  Map: ["map", "Map"],
  Poster: ["poster", "Poster"],
  HearASong: ["hear-a-song", "Hear a song"],
});

/** `impl StepExt for Step` */
export const POSTER_STEPS: StepExt<PosterStep> = stepExt({ One: "Design", Two: "Content", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultPosterPlaySettings(): PosterPlaySettings {
  return { next: "ClickNext" };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const posterBodyExt: BodyExt<PosterModuleData, PosterMode, PosterStep> = contentBodyExt<PosterContent, PosterMode, PosterStep>({
  kind: "Poster",
  modes: POSTER_MODES,
  steps: POSTER_STEPS,
  asBody: posterBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Poster" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to poster!" };
  },
  newContent: (mode, themeId) => ({
    editor_state: { step: POSTER_STEPS.default, steps_completed: [] },
    mode,
    audio: null,
    base: defaultDesignBaseContent(themeId),
    play_settings: defaultPosterPlaySettings(),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
});
