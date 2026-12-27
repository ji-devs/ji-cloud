// Alef-Bet Wheel's body: its modes and steps, limits, play settings, when it is complete, and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/alef_bet_wheel.rs. Used by: module/kinds/alef-bet-wheel.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  alefBetWheelBody,
  bodyToBodyByKind,
  type AlefBetWheelContent,
  type AlefBetWheelMode,
  type AlefBetWheelModuleData,
  type AlefBetWheelPlaySettings,
  type AlefBetWheelStep,
  type WheelLetter,
  type WheelVowel,
  type WheelWord,
} from "../../contract/index";
import { trim } from "../trim";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent } from "./design";

/** Most sounds, words or pictures in a teacher's own list. */
export const MAX_ITEMS = 40;

/** Every variant of WheelLetter, in the order of the alef-bet. */
export const WHEEL_LETTERS: readonly WheelLetter[] = [
  "Alef", "Bet", "Vet", "Gimel", "Dalet", "Hey", "Vav", "Zayin", "Chet", "Tet", "Yud", "Kaf", "Chaf", "Lamed", "Mem", "Nun", "Samech", "Ayin",
  "Pey", "Fey", "Tsadi", "Kuf", "Resh", "Shin", "Sin", "Tav", "TavNoDagesh",
];
/** Every variant of WheelVowel, in the order of the star. */
export const WHEEL_VOWELS: readonly WheelVowel[] = ["Kamatz", "Patach", "Tsere", "Segol", "Chirik", "Cholam"];

/** `impl ModeExt for Mode` */
export const ALEF_BET_WHEEL_MODES: ModeExt<AlefBetWheelMode> = modeExt<AlefBetWheelMode>("Explore", {
  Explore: ["explore", "Spin & explore"],
  BuildTheSound: ["build-the-sound", "Build the sound"],
  SayItFast: ["say-it-fast", "Say it fast"],
  WordBuilder: ["word-builder", "Word builder"],
  LetterBalloons: ["letter-balloons", "Letter balloons"],
  WordBalloons: ["word-balloons", "Word balloons"],
  PictureBalloons: ["picture-balloons", "Picture balloons"],
});

/** `impl StepExt for Step` */
export const ALEF_BET_WHEEL_STEPS: StepExt<AlefBetWheelStep> = stepExt({ One: "Content", Two: "Settings", Three: "Preview" });

/** PlaySettings::default() */
export function defaultAlefBetWheelPlaySettings(): AlefBetWheelPlaySettings {
  return {
    show_english: true,
    play_sounds: true,
    rounds: 5,
    tries: null,
    time_limit: 30,
    allow_skip: true,
    balloon_speed: "Medium",
    tricky: true,
    play_words: true,
    blend_slider: true,
  };
}

/** PlaySettings::for_mode: of a new activity. A round of balloons takes longer than a question. */
function newPlaySettings(mode: AlefBetWheelMode): AlefBetWheelPlaySettings {
  const settings = defaultAlefBetWheelPlaySettings();
  if (mode === "LetterBalloons" || mode === "WordBalloons") return { ...settings, rounds: 3 };
  return mode === "PictureBalloons" ? { ...settings, time_limit: 60 } : settings;
}

function isWordValid(word: WheelWord, mode: AlefBetWheelMode): boolean {
  return trim(word.text) !== "" && word.parts.length > 0 && (mode !== "PictureBalloons" || word.image !== null);
}

/** Content::is_complete: the lists are within their limit and every word can be played. An empty list has a fallback. */
export function isAlefBetWheelContentComplete({ mode, sounds, words }: AlefBetWheelContent): boolean {
  return sounds.length <= MAX_ITEMS && words.length <= MAX_ITEMS && words.every((word) => isWordValid(word, mode));
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const alefBetWheelBodyExt: BodyExt<AlefBetWheelModuleData, AlefBetWheelMode, AlefBetWheelStep> = contentBodyExt<
  AlefBetWheelContent,
  AlefBetWheelMode,
  AlefBetWheelStep
>({
  kind: "AlefBetWheel",
  modes: ALEF_BET_WHEEL_MODES,
  steps: ALEF_BET_WHEEL_STEPS,
  chooseModeHeader: "How will students use the Alef-Bet Wheel?",
  chooseModeSubtitle: "Each one is an activity of its own. Add as many as you like to your JIG.",
  asBody: alefBetWheelBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "AlefBetWheel" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to alef-bet wheel!" };
  },
  newContent: (mode, themeId) => ({
    base: defaultDesignBaseContent(themeId),
    editor_state: { step: ALEF_BET_WHEEL_STEPS.default, steps_completed: [] },
    mode,
    letters: [],
    vowels: [],
    sounds: [],
    words: [],
    play_settings: newPlaySettings(mode),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: isAlefBetWheelContentComplete,
});
