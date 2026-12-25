// Listen & Learn's body: its modes and steps, play settings and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/tapping_board.rs and tapping_board/play_settings.rs. Used by: index.ts and
// module/kinds/tapping-board.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  bodyToBodyByKind,
  tappingBoardBody,
  type TappingBoardContent,
  type TappingBoardMode,
  type TappingBoardModuleData,
  type TappingBoardPlaySettings,
  type TappingBoardStep,
} from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** `impl ModeExt for Mode` */
export const TAPPING_BOARD_MODES: ModeExt<TappingBoardMode> = modeExt<TappingBoardMode>("Words", {
  Words: ["words", "Words"],
  Images: ["images", "Images"],
  Talk: ["talk", "Talking Pictures"],
  Read: ["read", "Read Along"],
  Scene: ["scene", "Scene"],
  PhotoAlbum: ["photo-album", "Photo Album"],
  Comic: ["comic", "Comics"],
  Timeline: ["timeline", "Timeline"],
  FamilyTree: ["family-tree", "Family Tree"],
});

/** `impl StepExt for Step` */
export const TAPPING_BOARD_STEPS: StepExt<TappingBoardStep> = stepExt({ One: "Design", Two: "Content", Three: "Interaction", Four: "Settings", Five: "Preview" });

/** PlaySettings::default() */
export function defaultTappingBoardPlaySettings(): TappingBoardPlaySettings {
  return { hint: "None", next: "Continue" };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const tappingBoardBodyExt: BodyExt<TappingBoardModuleData, TappingBoardMode, TappingBoardStep> = contentBodyExt<
  TappingBoardContent,
  TappingBoardMode,
  TappingBoardStep
>({
  kind: "TappingBoard",
  modes: TAPPING_BOARD_MODES,
  steps: TAPPING_BOARD_STEPS,
  asBody: tappingBoardBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "TappingBoard" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to Listen & Learn!" };
  },
  newContent: (mode, themeId) => ({
    base: defaultDesignBaseContent(themeId),
    editor_state: { step: TAPPING_BOARD_STEPS.default, steps_completed: [] },
    mode,
    traces: [],
    play_settings: defaultTappingBoardPlaySettings(),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
});
