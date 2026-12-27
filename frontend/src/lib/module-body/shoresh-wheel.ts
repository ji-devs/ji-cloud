// Shoresh Wheel's body: its modes and steps, play settings, when it is complete, and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/shoresh_wheel.rs. Used by: module/kinds/shoresh-wheel.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  bodyToBodyByKind,
  shoreshWheelBody,
  type ShoreshWheelContent,
  type ShoreshWheelMode,
  type ShoreshWheelModuleData,
  type ShoreshWheelPlaySettings,
  type ShoreshWheelStep,
} from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** `impl ModeExt for Mode` */
export const SHORESH_WHEEL_MODES: ModeExt<ShoreshWheelMode> = modeExt<ShoreshWheelMode>("ExploreVerbs", {
  ExploreVerbs: ["explore-verbs", "Spin & explore verbs"],
  BuildTheShoresh: ["build-the-shoresh", "Build the shoresh"],
  MakeTheVerb: ["make-the-verb", "Make the verb"],
});

/** `impl StepExt for Step` */
export const SHORESH_WHEEL_STEPS: StepExt<ShoreshWheelStep> = stepExt({ One: "Content", Two: "Settings", Three: "Preview" });

/** PlaySettings::default() */
export function defaultShoreshWheelPlaySettings(): ShoreshWheelPlaySettings {
  return { show_english: true, rounds: 5, tries: null };
}

/** PlaySettings::for_mode: finding the root letters makes a verb longer. */
function newPlaySettings(mode: ShoreshWheelMode): ShoreshWheelPlaySettings {
  const settings = defaultShoreshWheelPlaySettings();
  return mode === "BuildTheShoresh" ? { ...settings, rounds: 3 } : settings;
}

/** Content::is_complete: every root is three Hebrew letters. */
export function isShoreshWheelContentComplete({ roots }: ShoreshWheelContent): boolean {
  return roots.every((root) => /^[\u05d0-\u05ea]{3}$/.test(root));
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const shoreshWheelBodyExt: BodyExt<ShoreshWheelModuleData, ShoreshWheelMode, ShoreshWheelStep> = contentBodyExt<
  ShoreshWheelContent,
  ShoreshWheelMode,
  ShoreshWheelStep
>({
  kind: "ShoreshWheel",
  modes: SHORESH_WHEEL_MODES,
  steps: SHORESH_WHEEL_STEPS,
  chooseModeHeader: "How will students use the Shoresh Wheel?",
  chooseModeSubtitle: "Each one is an activity of its own. Add as many as you like to your JIG.",
  asBody: shoreshWheelBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "ShoreshWheel" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to shoresh wheel!" };
  },
  newContent: (mode, themeId) => ({
    base: defaultDesignBaseContent(themeId),
    editor_state: { step: SHORESH_WHEEL_STEPS.default, steps_completed: [] },
    mode,
    roots: [],
    binyanim: [],
    tenses: [],
    play_settings: newPlaySettings(mode),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: isShoreshWheelContentComplete,
});
