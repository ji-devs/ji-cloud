// What the four card kinds (memory, matching, flashcards, card-quiz) share: modes, steps, card and pair validity, card
// text length, the default base content, and the BodyExt of a kind whose content is `{ base, player_settings }`.
//
// Copies shared/rust/src/domain/module/body/_groups/cards.rs, and MIN_LIST_WORDS / MAX_LIST_WORDS of
// shared/rust/src/config.rs. Used by: groups/cards and the card kinds' files here.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
// The Deserialize impl for the old Card enum form has no copy: the backend sends every stored card re-serialized.
import type {
  Body,
  CardPair,
  CardsBaseContent,
  CardsCard,
  CardsMode,
  CardsStep,
  ModuleKind,
  Result,
  ThemeId,
} from "../../contract/index";
import { BODY_EXT_DEFAULTS, cannotConvert, DEFAULT_THEME_ID, defaultModuleAssist, type BodyExt, type ModeExt, type StepExt } from "./body";

/** Minimum amount of words which should be added to a list for a game (config.rs:15). */
export const MIN_LIST_WORDS = 2;
/** Maximum amount of words which should be added to a list for a game (config.rs:18). */
export const MAX_LIST_WORDS = 14;

const MODE_STR_IDS: Readonly<Record<CardsMode, string>> = {
  Duplicate: "duplicate",
  WordsAndImages: "words-images",
  BeginsWith: "begins-with",
  Lettering: "lettering",
  Riddles: "riddles",
  Opposites: "opposites",
  Synonyms: "synonyms",
  Translate: "translate",
  Images: "images",
};

const STR_DUPLICATE = "Duplicate";
const STR_WORDS_IMAGES = "Words & Images";
const STR_BEGINS_WITH = "Begins with...";
const STR_LETTERING = "Script & Print";
const STR_RIDDLES = "Riddles";
const STR_OPPOSITES = "Opposites";
const STR_SYNONYMS = "Synonyms";
const STR_TRANSLATE = "Translation";
const STR_IMAGES = "Images";

const MODE_LABELS: Readonly<Record<CardsMode, string>> = {
  Duplicate: STR_DUPLICATE,
  WordsAndImages: STR_WORDS_IMAGES,
  BeginsWith: STR_BEGINS_WITH,
  Lettering: STR_LETTERING,
  Riddles: STR_RIDDLES,
  Opposites: STR_OPPOSITES,
  Synonyms: STR_SYNONYMS,
  Translate: STR_TRANSLATE,
  Images: STR_IMAGES,
};

/** `impl ModeExt for Mode` */
export const CARDS_MODES: ModeExt<CardsMode> = {
  default: "Duplicate",
  list: ["Duplicate", "WordsAndImages", "Lettering", "Images", "BeginsWith", "Riddles", "Opposites", "Synonyms", "Translate"],
  asStrId: (mode) => MODE_STR_IDS[mode],
  label: (mode) => MODE_LABELS[mode],
};

const STR_CONTENT = "Content";
const STR_DESIGN = "Design";
const STR_SETTINGS = "Settings";
const STR_PREVIEW = "Preview";

const STEP_LIST: readonly CardsStep[] = ["One", "Two", "Three", "Four"];
const STEP_LABELS: Readonly<Record<CardsStep, string>> = {
  One: STR_CONTENT,
  Two: STR_DESIGN,
  Three: STR_SETTINGS,
  Four: STR_PREVIEW,
};

/** `impl StepExt for Step` */
export const CARDS_STEPS: StepExt<CardsStep> = {
  default: "One",
  list: STEP_LIST,
  preview: "Four",
  next: (step) => STEP_LIST[STEP_LIST.indexOf(step) + 1],
  asNumber: (step) => STEP_LIST.indexOf(step) + 1,
  label: (step) => STEP_LABELS[step],
};

/** BaseContent::default() with the given mode and theme (its Default is Duplicate and Blank). */
export function newCardsBaseContent(mode: CardsMode = CARDS_MODES.default, theme: ThemeId = DEFAULT_THEME_ID): CardsBaseContent {
  // question_ids stays absent: `skip_serializing_if = "Vec::is_empty"`.
  return {
    editor_state: { step: CARDS_STEPS.default, steps_completed: [] },
    instructions: defaultModuleAssist(),
    feedback: defaultModuleAssist(),
    mode,
    pairs: [],
    theme,
    background: null,
  };
}

/** str::trim().is_empty(): Rust trims White_Space, which has U+0085 and not U+FEFF, the opposite of String.trim. */
function isBlank(text: string): boolean {
  return /^\p{White_Space}*$/u.test(text);
}

/** Card::is_empty */
export function isCardEmpty(card: CardsCard): boolean {
  const content = card.card_content;
  return "Text" in content ? isBlank(content.Text) : content.Image === null;
}

const isText = (card: CardsCard): boolean => "Text" in card.card_content;

/** Mode::pairs_valid. True for no pairs. */
export function pairsValid(mode: CardsMode, pairs: readonly CardPair[]): boolean {
  const firstIsText = mode !== "Images";
  const secondIsText = mode !== "Images" && mode !== "WordsAndImages";
  return pairs.every(
    ([first, second]) =>
      !isCardEmpty(first) && !isCardEmpty(second) && isText(first) === firstIsText && isText(second) === secondIsText,
  );
}

/** BaseContent::is_valid */
export function isCardsBaseContentValid(base: CardsBaseContent): boolean {
  return base.pairs.length >= MIN_LIST_WORDS && pairsValid(base.mode, base.pairs);
}

const graphemes = new Intl.Segmenter("und", { granularity: "grapheme" });

/** get_card_text_length: extended grapheme clusters; 0 for an image. */
export function getCardTextLength(card: CardsCard): number {
  return "Text" in card.card_content ? [...graphemes.segment(card.card_content.Text)].length : 0;
}

/** get_longest_card_text_length; 0 for no cards. */
export function getLongestCardTextLength(cards: Iterable<CardsCard>): number {
  let longest = 0;
  for (const card of cards) longest = Math.max(longest, getCardTextLength(card));
  return longest;
}

/** The ModuleData of a card kind. */
export type CardsModuleData<PlayerSettings> = {
  content: { base: CardsBaseContent; player_settings: PlayerSettings } | null;
};

/** choose_mode_list() of matching and flashcards: every mode but Duplicate. */
export const CARDS_MODES_WITHOUT_DUPLICATE: readonly CardsMode[] = CARDS_MODES.list.filter((mode) => mode !== "Duplicate");

/** What a card kind's own `impl BodyExt` and `impl BodyConvert` add to the members all four write alike. */
export interface CardsKind<PlayerSettings> {
  readonly kind: ModuleKind;
  defaultPlayerSettings(): PlayerSettings;
  asBody(raw: CardsModuleData<PlayerSettings>): Body;
  tryFromBody(body: Body): Result<CardsModuleData<PlayerSettings>, string>;
  /** choose_mode_list(), for a kind that overrides it. */
  readonly chooseModeList?: readonly CardsMode[];
  /** The kinds of convertable_list, in its order, with their convert_to_*. */
  readonly convertTo: readonly (readonly [ModuleKind, (raw: CardsModuleData<PlayerSettings>) => Body])[];
}

/** BodyExt of a card kind. */
export function cardsBodyExt<PlayerSettings>(kind: CardsKind<PlayerSettings>): BodyExt<CardsModuleData<PlayerSettings>, CardsMode, CardsStep> {
  type RawData = CardsModuleData<PlayerSettings>;
  const setStepsCompleted = (raw: RawData, steps: Iterable<CardsStep>): void => {
    if (raw.content !== null) raw.content.base.editor_state.steps_completed = [...new Set(steps)];
  };
  const getStepsCompleted = (raw: RawData): Set<CardsStep> | undefined =>
    raw.content === null ? undefined : new Set(raw.content.base.editor_state.steps_completed);
  return {
    ...BODY_EXT_DEFAULTS,
    kind: kind.kind,
    modes: CARDS_MODES,
    steps: CARDS_STEPS,
    chooseModeList: kind.chooseModeList ?? CARDS_MODES.list,
    convertableList: kind.convertTo.map(([target]) => target),
    asBody: kind.asBody,
    tryFromBody: kind.tryFromBody,
    isComplete: (raw) => raw.content !== null && isCardsBaseContentValid(raw.content.base),
    newWithModeAndTheme: (mode, themeId) => ({
      content: { base: newCardsBaseContent(mode, themeId), player_settings: kind.defaultPlayerSettings() },
    }),
    mode: (raw) => raw.content?.base.mode,
    requiresChooseMode: (raw) => raw.content === null,
    getTheme: (raw) => raw.content?.base.theme,
    setTheme: (raw, themeId) => {
      if (raw.content !== null) raw.content.base.theme = themeId;
    },
    getEditorStateStep: (raw) => raw.content?.base.editor_state.step,
    setEditorStateStep: (raw, step) => {
      if (raw.content !== null) raw.content.base.editor_state.step = step;
    },
    getEditorStateStepsCompleted: getStepsCompleted,
    setEditorStateStepsCompleted: setStepsCompleted,
    insertEditorStateStepCompleted: (raw, step) => {
      const steps = getStepsCompleted(raw);
      if (steps !== undefined) setStepsCompleted(raw, steps.add(step));
    },
    convertToBody: (raw, target) => {
      const convert = kind.convertTo.find(([to]) => to === target)?.[1];
      return convert === undefined ? cannotConvert(target) : { ok: true, value: convert(raw) };
    },
  };
}

/**
 * The body of every convert_to_* between card kinds: the same base, the target's default player settings. The base is
 * shared with the source, not copied: both callers only send the result to the API.
 */
export function convertCardsData<PlayerSettings>(
  raw: CardsModuleData<unknown>,
  defaultPlayerSettings: () => PlayerSettings,
): CardsModuleData<PlayerSettings> {
  return { content: raw.content === null ? null : { base: raw.content.base, player_settings: defaultPlayerSettings() } };
}
