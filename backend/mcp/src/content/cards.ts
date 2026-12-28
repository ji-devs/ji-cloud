// The four games with pairs of cards: memory, matching, flashcards and the quiz game.
import { isDeepStrictEqual } from "node:util";
import * as z from "zod/v4";
import { cardsBaseContentToWire } from "../../../../frontend/src/contract/adapters";
import type { CardPair, CardsBaseContent, CardsCard, CardsMode, DisplayMode } from "../../../../frontend/src/contract/index";
import type { BodyExt } from "../../../../frontend/src/lib/module-body/body";
import { cardQuizBodyExt } from "../../../../frontend/src/lib/module-body/card-quiz";
import { CARDS_MODES, MAX_LIST_WORDS, MIN_LIST_WORDS, pairsValid, type CardsModuleData } from "../../../../frontend/src/lib/module-body/cards";
import { flashcardsBodyExt } from "../../../../frontend/src/lib/module-body/flashcards";
import { matchingBodyExt } from "../../../../frontend/src/lib/module-body/matching";
import { memoryBodyExt } from "../../../../frontend/src/lib/module-body/memory";
import { ToolError } from "../errors";
import { imageRef, imageSize, parseImageRef } from "../images";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { readLayer, writeLayer } from "./elements";
import { COMMON_FIELDS, defineKind, modeNames, namesOf, readAssist, seconds, writeAssist } from "./kind";
import { letterCount } from "./text";

const MAX_CARD_CHARS = 80;

const cardText = z.string().min(1).refine((text) => letterCount(text) <= MAX_CARD_CHARS);
const cardSchema = z.union(
  [cardText, z.strictObject({ text: cardText, recording: recordingField }), z.strictObject({ image: z.string(), recording: recordingField })],
  "a text of at most 80 letters, { text } or { image }, the last two with a `recording` or without",
);
type CardInput = z.infer<typeof cardSchema>;
/** The same card twice has one side. */
const pairSchema = z.union([z.tuple([cardSchema, cardSchema]), z.tuple([cardSchema])], "[first card, second card], or [card] for two that are the same");
type PairInput = z.infer<typeof pairSchema>;

const modes = modeNames<CardsMode>(CARDS_MODES);

const CARDS_FIELDS = {
  ...COMMON_FIELDS,
  background: z.string().nullable().optional(),
  mode: modes.schema.optional(),
  pairs: z.array(pairSchema).min(MIN_LIST_WORDS).max(MAX_LIST_WORDS).optional(),
};
type CardsInput = z.infer<z.ZodObject<typeof CARDS_FIELDS>>;

const isPicture = (card: CardInput | undefined): boolean => typeof card === "object" && "image" in card;
const textOf = (card: CardInput): string | undefined => (typeof card === "string" ? card : "text" in card ? card.text : undefined);
const recordingOf = (card: CardInput): string | null | undefined => (typeof card === "string" ? undefined : card.recording);

/** What the pairs look like, if the app doesn't say. */
function modeOfPairs(pairs: readonly PairInput[]): CardsMode {
  if (pairs.every((pair) => pair.length === 1)) return pairs.some(([card]) => isPicture(card)) ? "Images" : "Duplicate";
  const [first] = pairs;
  if (isPicture(first?.[0])) return "Images";
  return isPicture(first?.[1]) ? "WordsAndImages" : "Translate";
}

const isSame = (card: CardsCard, input: CardInput): boolean => {
  const { card_content } = card;
  if ("Text" in card_content) return card_content.Text === textOf(input);
  return card_content.Image !== null && typeof input === "object" && "image" in input && imageRef(card_content.Image) === input.image;
};

const isSameTwice = ([first, second]: CardPair): boolean => isDeepStrictEqual(first.card_content, second.card_content);

async function writeContent(input: CardInput): Promise<CardsCard["card_content"]> {
  if (typeof input === "string") return { Text: input };
  if ("text" in input) return { Text: input.text };
  const image = parseImageRef(input.image);
  // Fails for one that isn't there
  await imageSize(image);
  return { Image: image };
}

const writeCard = async (input: CardInput, saved: CardsCard | undefined): Promise<CardsCard> => ({
  ...(saved ?? { card_content: await writeContent(input) }),
  audio: await writeRecording(saved?.audio ?? null, recordingOf(input)),
});

/** A pair that is there already keeps its recordings, but for one that the app names. */
async function writePair([first, second = first]: PairInput, saved: readonly CardPair[]): Promise<CardPair> {
  const old = saved.find((pair) => isSame(pair[0], first) && isSame(pair[1], second));
  return [await writeCard(first, old?.[0]), await writeCard(second, old?.[1])];
}

const STR_SIDES: Readonly<Partial<Record<CardsMode, string>>> = {
  Images: "pictures on both cards",
  WordsAndImages: "a text on the first card and a picture on the second",
};

async function writeCards(base: CardsBaseContent, input: CardsInput, isNew: boolean, allowed: readonly CardsMode[]): Promise<void> {
  base.instructions = await writeAssist(base.instructions, "instructions", input);
  base.feedback = await writeAssist(base.feedback, "feedback", input);
  if (input.background !== undefined) base.background = writeLayer(input.background);
  if (isNew && input.pairs === undefined) throw new ToolError("`pairs` is missing.");
  if (input.pairs !== undefined) base.pairs = await Promise.all(input.pairs.map((pair) => writePair(pair, base.pairs)));
  const guessed = input.pairs === undefined ? base.mode : modeOfPairs(input.pairs);
  // The mode that a person chose, such as riddles, stays while the pairs fit it. Any two texts pass for the same card twice.
  const isKept = !isNew && pairsValid(base.mode, base.pairs) && (base.mode === "Duplicate" ? base.pairs.every(isSameTwice) : guessed !== "Duplicate");
  base.mode = modes.mode(input.mode, isKept ? base.mode : guessed);
  if (!allowed.includes(base.mode)) throw new ToolError(`The mode "${CARDS_MODES.asStrId(base.mode)}" isn't possible here. Use one of: ${allowed.map(CARDS_MODES.asStrId).join(", ")}.`);
  if (!pairsValid(base.mode, base.pairs)) throw new ToolError(`The mode "${CARDS_MODES.asStrId(base.mode)}" needs ${STR_SIDES[base.mode] ?? "a text on both cards"}, in every pair.`);
}

function readCard({ card_content, audio }: CardsCard): CardInput {
  if ("Text" in card_content) return audio === null ? card_content.Text : { text: card_content.Text, ...readRecording(audio) };
  return { image: card_content.Image === null ? "" : imageRef(card_content.Image), ...readRecording(audio) };
}

/** The same card twice is read as one, unless its two sides sound different. */
const readPair = ([first, second]: CardPair, mode: CardsMode): PairInput =>
  mode === "Duplicate" && isDeepStrictEqual(first.audio, second.audio) ? [readCard(first)] : [readCard(first), readCard(second)];

function readCards({ instructions, feedback, background, mode, pairs }: CardsBaseContent): object {
  return {
    ...readAssist("instructions", instructions),
    ...readAssist("feedback", feedback),
    background: readLayer(background),
    mode: CARDS_MODES.asStrId(mode),
    pairs: pairs.map((pair) => readPair(pair, mode)),
  };
}

function defineCards<Settings, Shape extends z.ZodRawShape>(parts: {
  readonly ext: BodyExt<CardsModuleData<Settings>, CardsMode, "One" | "Two" | "Three" | "Four">;
  readonly fields: Shape;
  write(settings: Settings, input: z.infer<z.ZodObject<Shape>>): void;
  read(settings: Settings): object;
}) {
  const { ext } = parts;
  const settingsSchema = z.object(parts.fields);
  return defineKind({
    ext: {
      ...ext,
      asBody: (raw: CardsModuleData<Settings>) => ext.asBody(raw.content === null ? raw : { content: { ...raw.content, base: cardsBaseContentToWire(raw.content.base) } }),
    },
    // The settings are kept beside the shared fields, for `write` to read them in their own type
    schema: z.strictObject({ ...CARDS_FIELDS, ...parts.fields }) as unknown as z.ZodType<CardsInput>,
    modeOf: ({ mode, pairs = [] }) => modes.mode(mode, modeOfPairs(pairs)),
    apply: async (content, input, isNew) => {
      await writeCards(content.base, input, isNew, ext.chooseModeList);
      parts.write(content.player_settings, settingsSchema.parse(input));
    },
    read: async ({ base, player_settings }) => ({ ...readCards(base), ...parts.read(player_settings) }),
  });
}

const timeLimit = seconds.min(5).nullable().optional();

export const memory = defineCards({
  ext: memoryBodyExt,
  fields: { timeLimit, pairsToShow: z.int().min(2).max(MAX_LIST_WORDS).nullable().optional() },
  write: (settings, input) => {
    if (input.timeLimit !== undefined) settings.time_limit = input.timeLimit;
    if (input.pairsToShow !== undefined) settings.pairs_to_display = input.pairsToShow;
  },
  read: ({ time_limit, pairs_to_display }) => ({ timeLimit: time_limit, pairsToShow: pairs_to_display }),
});

const ROUND_FIELDS = {
  choices: z.int().min(2).max(6).optional(),
  rounds: z.int().min(1).max(20).optional(),
  swap: z.boolean().optional(),
  timeLimit,
};
interface RoundSettings {
  n_choices: number;
  n_rounds: number;
  swap: boolean;
  time_limit: number | null;
}
const rounds = {
  fields: ROUND_FIELDS,
  write: (settings: RoundSettings, input: z.infer<z.ZodObject<typeof ROUND_FIELDS>>): void => {
    settings.n_choices = input.choices ?? settings.n_choices;
    settings.n_rounds = input.rounds ?? settings.n_rounds;
    settings.swap = input.swap ?? settings.swap;
    if (input.timeLimit !== undefined) settings.time_limit = input.timeLimit;
  },
  read: ({ n_choices, n_rounds, swap, time_limit }: RoundSettings) => ({ choices: n_choices, rounds: n_rounds, swap, timeLimit: time_limit }),
};

export const matching = defineCards({ ext: matchingBodyExt, ...rounds });
export const quizGame = defineCards({ ext: cardQuizBodyExt, ...rounds });

const DISPLAYS = { "one-card": "Single", "both-cards": "Double" } as const satisfies Record<string, DisplayMode>;
const displays = namesOf<keyof typeof DISPLAYS, DisplayMode>(DISPLAYS);

export const flashcards = defineCards({
  ext: flashcardsBodyExt,
  fields: { show: displays.schema.optional(), swap: z.boolean().optional(), pairsToShow: z.int().min(1).max(MAX_LIST_WORDS).nullable().optional() },
  write: (settings, input) => {
    if (input.show !== undefined) settings.display_mode = DISPLAYS[input.show];
    settings.swap = input.swap ?? settings.swap;
    if (input.pairsToShow !== undefined) settings.view_pairs = input.pairsToShow;
  },
  read: ({ display_mode, swap, view_pairs }) => ({ show: displays.name(display_mode), swap, pairsToShow: view_pairs }),
});
