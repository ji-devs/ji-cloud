// Word searches and crosswords: a list of words, from which the grid is made.
import * as z from "zod/v4";
import type { AgeBand, CheckAnswers, GridSize, WordItem, WordLanguage, WordListShows, WordPuzzlesContent } from "../../../../frontend/src/contract/index";
import { isWordPuzzlesContentComplete, wordPuzzlesBodyExt } from "../../../../frontend/src/lib/module-body/word-puzzles";
import { clueLanguage, MAX_CLUE_CHARS, MAX_COUNTDOWN_SECONDS, MAX_TOPIC_CHARS, MIN_COUNTDOWN_SECONDS, newWordItem, ownInstructions, trimText, wordErrorMessage } from "../../../../frontend/src/lib/module-body/word-puzzles/domain";
import { gridForm, MAX_WORDS, MIN_WORDS, wordErrors } from "../../../../frontend/src/lib/module-body/word-puzzles/validation";
import { generateCrossword } from "../../../../frontend/src/module/systems/word-puzzles/crossword";
import { generateWordSearch, gridWords } from "../../../../frontend/src/module/systems/word-puzzles/word-search";
import { ToolError } from "../errors";
import { imageRef, imageSize, parseImageRef } from "../images";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { DESIGN_FIELDS, readDesign, writeDesign } from "./design";
import { defineKind, namesOf } from "./kind";

const AGES = { "4-6": "Ages4To6", "7-9": "Ages7To9", "10-13": "Ages10To13" } as const satisfies Record<string, AgeBand>;
const LANGUAGES = { en: "English", he: "Hebrew" } as const satisfies Record<string, WordLanguage>;
const LIST_SHOWS = { words: "Words", pictures: "Pictures", sounds: "SoundOnly", clues: "Clues" } as const satisfies Record<string, WordListShows>;
const CHECKS = { "at-the-end": "AtTheEnd", "as-they-type": "AsTheyType" } as const satisfies Record<string, CheckAnswers>;
const ages = namesOf<keyof typeof AGES, AgeBand>(AGES);
const languages = namesOf<keyof typeof LANGUAGES, WordLanguage>(LANGUAGES);
const listShows = namesOf<keyof typeof LIST_SHOWS, WordListShows>(LIST_SHOWS);
const checks = namesOf<keyof typeof CHECKS, CheckAnswers>(CHECKS);

const PUZZLES = { "word-search": "WordSearch", crossword: "Crossword" } as const;

const wordSchema = z.strictObject({
  word: z.string().max(40),
  recording: recordingField,
  clue: z.string().max(MAX_CLUE_CHARS).optional(),
  clueRecording: recordingField,
  image: z.string().nullable().optional(),
});

/** A word that is there already keeps its recordings, but for one that the app names. */
async function writeWord({ word, recording, clue, clueRecording, image }: z.infer<typeof wordSchema>, saved: readonly WordItem[], language: WordLanguage): Promise<WordItem> {
  const text = trimText(word);
  const item = saved.find((old) => gridForm(old.text, language) === gridForm(text, language)) ?? newWordItem(crypto.randomUUID(), text, "Teacher");
  const picture = image === undefined ? item.image : image === null ? null : parseImageRef(image);
  // Fails for one that isn't there
  if (picture !== null && picture !== item.image) await imageSize(picture);
  const isSameClue = clue === undefined || clue === item.clue.text;
  const newClue = { ...item.clue, ...(isSameClue ? {} : { text: clue, origin: "Teacher" as const }), audio: await writeRecording(item.clue.audio, clueRecording, isSameClue) };
  return { ...item, text, audio: await writeRecording(item.audio, recording), image: picture, clue: newClue };
}

function checkWords({ words, topic, mode }: WordPuzzlesContent): void {
  const errors = wordErrors(words.map(({ text }) => text), topic.language, mode);
  const wrong = errors.flatMap((error, i) => (error === undefined ? [] : [`"${words[i]?.text}": ${wordErrorMessage(error, topic.language)}`]));
  if (wrong.length > 0) throw new ToolError(`Some words can't be used:\n${wrong.join("\n")}`);
  if (words.length < MIN_WORDS || words.length > MAX_WORDS) throw new ToolError(`A puzzle needs ${MIN_WORDS} to ${MAX_WORDS} words.`);
  const without = words.find(({ clue, image }) => clue.text === "" && image === null);
  if (mode === "Crossword" && without !== undefined) throw new ToolError(`Each word of a crossword needs a \`clue\` (or an \`image\`). "${without.text}" has none.`);
}

/** The sizes that the editor offers. */
const FIXED_SIZES = [8, 10, 12] as const;
const gridSizeSchema = z.union([z.literal("auto"), ...FIXED_SIZES.map((size) => z.literal(size))], `"auto", ${FIXED_SIZES.join(", ")}`);
const readGridSize = (size: GridSize): string | number => (size === "Auto" ? "auto" : size.Fixed);

function makeGrid(content: WordPuzzlesContent, gridSize: GridSize): void {
  const { words, topic, play_settings, mode } = content;
  const grid = gridWords(words, topic.language);
  const seed = Math.floor(Math.random() * 1_000_000);
  if (mode === "WordSearch") content.word_search = generateWordSearch(grid, gridSize, play_settings.directions, topic.language, seed) ?? null;
  else content.crossword = generateCrossword(grid, seed);
  if (!isWordPuzzlesContentComplete(content)) throw new ToolError("These words don't fit together in a puzzle. Use words that share more letters, or shorter ones.");
}

export const wordPuzzle = defineKind({
  ext: wordPuzzlesBodyExt,
  schema: z.strictObject({
    ...DESIGN_FIELDS,
    puzzle: z.enum(["word-search", "crossword"]).optional(),
    topic: z.string().max(MAX_TOPIC_CHARS).optional(),
    language: languages.schema.optional(),
    clueLanguage: languages.schema.optional(),
    ages: ages.schema.optional(),
    words: z.array(wordSchema).optional(),
    directions: z.strictObject({ across: z.boolean(), down: z.boolean(), diagonal: z.boolean(), backwards: z.boolean() }).optional(),
    wordListShows: listShows.schema.optional(),
    timer: z.union([z.enum(["off", "count-up"]), z.int().min(MIN_COUNTDOWN_SECONDS).max(MAX_COUNTDOWN_SECONDS)]).optional(),
    gridSize: gridSizeSchema.optional(),
    newLayout: z.boolean().optional(),
    playWordSound: z.boolean().optional(),
    hints: z.boolean().optional(),
    showScore: z.boolean().optional(),
    checkAnswers: checks.schema.optional(),
  }),
  modeOf: ({ puzzle }) => PUZZLES[puzzle ?? "word-search"],
  apply: async (content, input, isNew) => {
    if (isNew && input.words === undefined) throw new ToolError("`words` is missing.");
    content.base.instructions = ownInstructions(content.base.instructions, content.mode, content.topic);
    if (input.puzzle !== undefined) content.mode = PUZZLES[input.puzzle];
    const { topic, play_settings: settings } = content;
    topic.text = input.topic ?? topic.text;
    if (input.language !== undefined) topic.language = LANGUAGES[input.language];
    if (input.clueLanguage !== undefined) topic.clue_language = LANGUAGES[input.clueLanguage];
    if (input.ages !== undefined) topic.age = AGES[input.ages];
    await writeDesign(content.base, input, isNew);
    if (input.words !== undefined) content.words = await Promise.all(input.words.map((word) => writeWord(word, content.words, topic.language)));
    if (input.directions !== undefined) settings.directions = input.directions;
    if (input.wordListShows !== undefined) settings.word_list_shows = LIST_SHOWS[input.wordListShows];
    if (input.timer !== undefined) settings.timer = typeof input.timer === "number" ? { CountDown: { seconds: input.timer } } : input.timer === "off" ? "Off" : "CountUp";
    settings.play_word_sound = input.playWordSound ?? settings.play_word_sound;
    settings.hints = input.hints ?? settings.hints;
    settings.show_score = input.showScore ?? settings.show_score;
    if (input.checkAnswers !== undefined) settings.check_answers = CHECKS[input.checkAnswers];
    // The grid is the same until something in it changes
    if (input.newLayout === true || [input.words, input.puzzle, input.language, input.directions, input.gridSize].some((value) => value !== undefined)) {
      checkWords(content);
      const { gridSize } = input;
      if (gridSize !== undefined && content.mode !== "WordSearch") throw new ToolError("Only a word search has a `gridSize`.");
      makeGrid(content, gridSize === undefined ? (content.word_search?.grid_size ?? "Auto") : gridSize === "auto" ? "Auto" : { Fixed: gridSize });
    }
  },
  read: async ({ base, mode, topic, words, play_settings, word_search }) => ({
    ...(await readDesign(base)),
    puzzle: wordPuzzlesBodyExt.modes.asStrId(mode),
    topic: topic.text,
    language: languages.name(topic.language),
    ...(topic.language === "Hebrew" ? { clueLanguage: languages.name(clueLanguage(topic)) } : {}),
    ages: ages.name(topic.age),
    words: words.map(({ text, clue, image, audio }) => ({
      word: text,
      ...readRecording(audio),
      ...(clue.text === "" ? {} : { clue: clue.text }),
      ...readRecording(clue.audio, "clueRecording"),
      ...(image === null ? {} : { image: imageRef(image) }),
    })),
    directions: play_settings.directions,
    ...(mode === "WordSearch" ? { gridSize: readGridSize(word_search?.grid_size ?? "Auto") } : {}),
    wordListShows: listShows.name(play_settings.word_list_shows),
    playWordSound: play_settings.play_word_sound,
    timer: play_settings.timer === "Off" ? "off" : play_settings.timer === "CountUp" ? "count-up" : play_settings.timer.CountDown.seconds,
    hints: play_settings.hints,
    showScore: play_settings.show_score,
    checkAnswers: checks.name(play_settings.check_answers),
  }),
});
