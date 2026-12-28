// The body of a Say It: its steps, its settings and when it is complete. It has no modes.
//
// Copies shared/rust/src/domain/module/body/say_it.rs. Used by: module/kinds/say-it. Checked by: module-body.test.ts
// against contract/generated/fixtures/module-body.json.
import { bodyToBodyByKind, sayItBody, type SayItContent, type SayItModuleData, type SayItPlaySettings, type SayItStep } from "../../contract/index";
import { contentBodyExt, defaultModuleAssist, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "./body";

/** ITEM_COUNT: the most words or sentences. One is enough. */
export const SAY_IT_MAX_ITEMS = 30;
/** MAX_TEXT_CHARS */
export const SAY_IT_MAX_TEXT = 150;
/** TRIES: the most tries for a word. */
export const SAY_IT_MAX_TRIES = 6;
/** The scores go up to this, and so does the pass mark. */
export const SAY_IT_MAX_SCORE = 100;
/** The points of a word that is said perfectly. They are not saved with the activity. */
export const SAY_IT_POINTS_EACH = 2;

/** `impl StepExt for Step` */
export const SAY_IT_STEPS: StepExt<SayItStep> = stepExt({ One: "Content", Two: "Design", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultSayItPlaySettings(): SayItPlaySettings {
  return { tries: 3, pass_mark: 70, counts_in_score: true };
}

const isBetween = (value: number, most: number): boolean => value >= 1 && value <= most;

/** SayItItem::is_complete. A text without letters can't be compared with what a student says. */
export function isSayItTextComplete(text: string): boolean {
  return /\p{Alphabetic}/u.test(text) && [...text].length <= SAY_IT_MAX_TEXT;
}

/** Content::is_complete */
export function isSayItContentComplete({ items, play_settings: { tries, pass_mark } }: SayItContent): boolean {
  return (
    isBetween(items.length, SAY_IT_MAX_ITEMS) &&
    items.every(({ text }) => isSayItTextComplete(text)) &&
    isBetween(tries, SAY_IT_MAX_TRIES) &&
    (pass_mark === null || isBetween(pass_mark, SAY_IT_MAX_SCORE))
  );
}

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const sayItBodyExt: BodyExt<SayItModuleData, null, SayItStep> = contentBodyExt<SayItContent, null, SayItStep>({
  kind: "SayIt",
  modes: UNIT_MODE,
  steps: SAY_IT_STEPS,
  asBody: sayItBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "SayIt" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to say it!" };
  },
  newContent: (_mode, theme) => ({
    editor_state: { step: SAY_IT_STEPS.default, steps_completed: [] },
    theme,
    backgrounds: { layer_1: null, layer_2: null },
    instructions: defaultModuleAssist(),
    passed: defaultModuleAssist(),
    not_yet: defaultModuleAssist(),
    unit: "Words",
    pronunciation: "Israeli",
    items: [],
    play_settings: defaultSayItPlaySettings(),
  }),
  themed: (content) => content,
  isContentComplete: isSayItContentComplete,
});
