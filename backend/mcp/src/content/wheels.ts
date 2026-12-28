// The Alef-Bet Wheel and the Shoresh Wheel: games of Jigzi's own, for which an app chooses what is practised and the settings.
import * as z from "zod/v4";
import type {
  AlefBetWheelContent,
  AlefBetWheelMode,
  BalloonSpeed,
  Binyan,
  DesignBaseContent,
  ShoreshWheelMode,
  Tense,
  WheelLetter,
  WheelSound,
  WheelVowel,
  WheelWord,
} from "../../../../frontend/src/contract/index";
import { alefBetWheelBodyExt, MAX_ITEMS, WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../frontend/src/lib/module-body/alef-bet-wheel";
import { shoreshWheelBodyExt } from "../../../../frontend/src/lib/module-body/shoresh-wheel";
import { MAX_LETTERS, MAX_PARTS, splitWord, startOfWord, type SplitProblem } from "../../../../frontend/src/module/kinds/alef-bet-wheel/common/split-word";
import { BINYAN_LIST, TENSE_LIST } from "../../../../frontend/src/module/kinds/shoresh-wheel/verbs/conjugate";
import { ROOTS } from "../../../../frontend/src/module/kinds/shoresh-wheel/verbs/roots";
import { ToolError } from "../errors";
import { imageRef, imageSize, parseImageRef } from "../images";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { COMMON_FIELDS, defineKind, modeNames, namesOf, readAssist, writeAssist } from "./kind";

/** As many as the editor lets a person choose. */
const MAX_TRIES = 6;
const MAX_ROUNDS = 20;
/** The word builder has 12 words of its own. */
const MAX_ROUNDS_OF: Partial<Readonly<Record<AlefBetWheelMode, number>>> = { WordBuilder: 12, LetterBalloons: 10, WordBalloons: 10, PictureBalloons: 10 };

/** The app's words for a list of saved ones, such as "tav-no-dagesh" for TavNoDagesh. */
function choicesOf<Saved extends string>(all: readonly Saved[]) {
  const nameOf = (saved: Saved): string => saved.replace(/(?<=[a-z])[A-Z]/g, (letter) => `-${letter}`).toLowerCase();
  const names = all.map(nameOf);
  const [first = "", ...others] = names;
  return {
    names,
    nameOf,
    schema: z.enum([first, ...others]),
    /** In the order of `all`, each once. All of them are saved as none, as the editor does. */
    write: (chosen: readonly string[]): Saved[] => {
      const found = all.filter((saved) => chosen.includes(nameOf(saved)));
      return found.length === all.length ? [] : found;
    },
    of: (name: string): Saved | undefined => all.find((saved) => nameOf(saved) === name),
  };
}

async function writeAssists(base: DesignBaseContent, input: z.infer<z.ZodObject<typeof COMMON_FIELDS>>): Promise<void> {
  base.instructions = await writeAssist(base.instructions, "instructions", input);
  base.feedback = await writeAssist(base.feedback, "feedback", input);
}
const readAssists = ({ instructions, feedback }: DesignBaseContent): object => ({ ...readAssist("instructions", instructions), ...readAssist("feedback", feedback) });

// ---------- Alef-Bet Wheel ----------

const letters = choicesOf<WheelLetter>(WHEEL_LETTERS);
const vowels = choicesOf<WheelVowel>(WHEEL_VOWELS);
export const WHEEL_LETTER_NAMES = letters.names;
export const WHEEL_VOWEL_NAMES = vowels.names;
const alefBetModes = modeNames<AlefBetWheelMode>(alefBetWheelBodyExt.modes);
const SPEEDS = { slow: "Slow", medium: "Medium", fast: "Fast" } as const satisfies Record<string, BalloonSpeed>;
const speeds = namesOf<keyof typeof SPEEDS, BalloonSpeed>(SPEEDS);

const soundSchema = z.strictObject({ letter: letters.schema, vowel: vowels.schema.nullable().optional() });
const wordSchema = z.strictObject({ word: z.string().max(40), meaning: z.string().max(60).optional(), image: z.string().nullable().optional(), recording: recordingField });

const WORD_MODES: readonly AlefBetWheelMode[] = ["WordBuilder", "WordBalloons", "PictureBalloons"];
/** The only games that ask for sounds of a list. */
const SOUND_MODES: readonly AlefBetWheelMode[] = ["BuildTheSound", "LetterBalloons"];

/** As the editor says it. */
const PROBLEMS: Readonly<Record<SplitProblem, string>> = {
  Empty: "it's empty",
  NotHebrew: "it has to be one Hebrew word, without spaces or other signs",
  NoVowels: "it needs its vowels (nikud), so that students know which sounds to build",
  NoStart: "its first letter needs its vowel (nikud), so that students know how the word starts",
  Oo: "the wheel has no “oo” sound (kubutz or shuruk)",
  TooLong: `it's too long: at most ${MAX_PARTS} letters to build, and ${MAX_LETTERS} on a balloon`,
};

/** The sounds that a word is built from; for balloons only the one it starts with. */
function partsOf(text: string, mode: AlefBetWheelMode): WheelWord["parts"] {
  const split = mode === "WordBuilder" ? splitWord(text) : startOfWord(text);
  if (!split.ok) throw new ToolError(`The word "${text}" can't be used: ${PROBLEMS[split.problem]}.`);
  return split.parts;
}

/** A word that is there already keeps what isn't named. */
async function writeWord({ word, meaning, image, recording }: z.infer<typeof wordSchema>, saved: readonly WheelWord[], mode: AlefBetWheelMode): Promise<WheelWord> {
  const text = word.trim();
  const item = saved.find((old) => old.text.trim() === text) ?? { id: crypto.randomUUID(), text, meaning: "", parts: [], image: null, audio: null };
  const picture = image === undefined ? item.image : image === null ? null : parseImageRef(image);
  // Fails for one that isn't there
  if (picture !== null && picture !== item.image) await imageSize(picture);
  return { ...item, text, meaning: meaning ?? item.meaning, parts: partsOf(text, mode), image: picture, audio: await writeRecording(item.audio, recording) };
}

function writeSound({ letter, vowel }: z.infer<typeof soundSchema>): WheelSound {
  const [wheelLetter, wheelVowel] = [letters.of(letter), vowel == null ? null : vowels.of(vowel)];
  if (wheelLetter === undefined || wheelVowel === undefined) throw new Error("a sound that the schema let through");
  return { letter: wheelLetter, vowel: wheelVowel };
}

function checkAlefBet({ mode, words, sounds }: AlefBetWheelContent): void {
  const label = alefBetWheelBodyExt.modes.asStrId(mode);
  if (words.length > 0 && !WORD_MODES.includes(mode)) throw new ToolError(`${label} has no \`words\`. They're for word-builder, word-balloons and picture-balloons. Give [] to take them out.`);
  if (sounds.length > 0 && !SOUND_MODES.includes(mode)) throw new ToolError(`${label} has no \`sounds\`. They're for build-the-sound and letter-balloons. Give [] to take them out.`);
  if (mode === "LetterBalloons" && sounds.some(({ vowel }) => vowel !== null)) throw new ToolError("In letter-balloons students look for letters: give `sounds` without a `vowel`.");
  const bare = words.find(({ image }) => image === null);
  if (mode === "PictureBalloons" && bare !== undefined) throw new ToolError(`Each word of picture-balloons needs an \`image\`. "${bare.text}" has none.`);
}

const SWITCHES = { showEnglish: "show_english", playSounds: "play_sounds", allowSkip: "allow_skip", trickier: "tricky", playWords: "play_words", blendSlider: "blend_slider" } as const;
type Switch = keyof typeof SWITCHES;
const switches = Object.entries(SWITCHES) as [Switch, (typeof SWITCHES)[Switch]][];

export const alefBetWheel = defineKind({
  ext: alefBetWheelBodyExt,
  schema: z.strictObject({
    ...COMMON_FIELDS,
    mode: alefBetModes.schema.optional(),
    letters: z.array(letters.schema).optional(),
    vowels: z.array(vowels.schema).optional(),
    sounds: z.array(soundSchema).max(MAX_ITEMS).optional(),
    words: z.array(wordSchema).max(MAX_ITEMS).optional(),
    rounds: z.int().min(1).max(MAX_ROUNDS).optional(),
    tries: z.int().min(1).max(MAX_TRIES).nullable().optional(),
    timeLimit: z.union([z.literal(30), z.literal(60), z.literal(120)], "30, 60 or 120").optional(),
    balloonSpeed: speeds.schema.optional(),
    showEnglish: z.boolean().optional(),
    playSounds: z.boolean().optional(),
    allowSkip: z.boolean().optional(),
    trickier: z.boolean().optional(),
    playWords: z.boolean().optional(),
    blendSlider: z.boolean().optional(),
  }),
  modeOf: ({ mode }) => alefBetModes.mode(mode, "Explore"),
  apply: async (content, input) => {
    content.mode = alefBetModes.mode(input.mode, content.mode);
    const { mode, base, play_settings: settings } = content;
    await writeAssists(base, input);
    if (input.letters !== undefined) content.letters = letters.write(input.letters);
    if (input.vowels !== undefined) content.vowels = vowels.write(input.vowels);
    if (input.sounds !== undefined) content.sounds = input.sounds.map(writeSound);
    if (input.words !== undefined) content.words = await Promise.all(input.words.map((word) => writeWord(word, content.words, mode)));
    // Another game splits the words another way
    else if (input.mode !== undefined && WORD_MODES.includes(mode)) content.words = content.words.map((word) => ({ ...word, parts: partsOf(word.text, mode) }));
    checkAlefBet(content);
    const mostRounds = MAX_ROUNDS_OF[mode] ?? MAX_ROUNDS;
    if (input.rounds !== undefined && input.rounds > mostRounds) throw new ToolError(`${alefBetWheelBodyExt.modes.asStrId(mode)} has at most ${mostRounds} \`rounds\`.`);
    settings.rounds = Math.min(input.rounds ?? settings.rounds, mostRounds);
    if (input.tries !== undefined) settings.tries = input.tries;
    settings.time_limit = input.timeLimit ?? settings.time_limit;
    if (input.balloonSpeed !== undefined) settings.balloon_speed = SPEEDS[input.balloonSpeed];
    for (const [name, saved] of switches) settings[saved] = input[name] ?? settings[saved];
  },
  read: async ({ base, mode, letters: chosen, vowels: chosenVowels, sounds, words, play_settings }) => ({
    ...readAssists(base),
    mode: alefBetWheelBodyExt.modes.asStrId(mode),
    letters: chosen.map(letters.nameOf),
    vowels: chosenVowels.map(vowels.nameOf),
    sounds: sounds.map(({ letter, vowel }) => ({ letter: letters.nameOf(letter), ...(vowel === null ? {} : { vowel: vowels.nameOf(vowel) }) })),
    words: words.map(({ text, meaning, image, audio }) => ({ word: text, ...(meaning === "" ? {} : { meaning }), ...(image === null ? {} : { image: imageRef(image) }), ...readRecording(audio) })),
    rounds: play_settings.rounds,
    tries: play_settings.tries,
    timeLimit: play_settings.time_limit,
    balloonSpeed: speeds.name(play_settings.balloon_speed),
    ...Object.fromEntries(switches.map(([name, saved]) => [name, play_settings[saved]])),
  }),
});

// ---------- Shoresh Wheel ----------

const binyanim = choicesOf<Binyan>(BINYAN_LIST);
const tenses = choicesOf<Tense>(TENSE_LIST);
const roots = choicesOf(ROOTS.map((root) => root.letters));
export const BINYAN_NAMES = binyanim.names;
export const TENSE_NAMES = tenses.names;
const shoreshModes = modeNames<ShoreshWheelMode>(shoreshWheelBodyExt.modes);

export const shoreshWheel = defineKind({
  ext: shoreshWheelBodyExt,
  schema: z.strictObject({
    ...COMMON_FIELDS,
    mode: shoreshModes.schema.optional(),
    roots: z.array(roots.schema).optional(),
    binyanim: z.array(binyanim.schema).optional(),
    tenses: z.array(tenses.schema).optional(),
    rounds: z.int().min(1).max(MAX_ROUNDS).optional(),
    tries: z.int().min(1).max(MAX_TRIES).nullable().optional(),
    showEnglish: z.boolean().optional(),
  }),
  modeOf: ({ mode }) => shoreshModes.mode(mode, "ExploreVerbs"),
  apply: async (content, input) => {
    content.mode = shoreshModes.mode(input.mode, content.mode);
    const settings = content.play_settings;
    await writeAssists(content.base, input);
    if (input.roots !== undefined) content.roots = roots.write(input.roots);
    if (input.binyanim !== undefined) content.binyanim = binyanim.write(input.binyanim);
    if (input.tenses !== undefined) content.tenses = tenses.write(input.tenses);
    settings.rounds = input.rounds ?? settings.rounds;
    if (input.tries !== undefined) settings.tries = input.tries;
    settings.show_english = input.showEnglish ?? settings.show_english;
  },
  read: async (content) => ({
    ...readAssists(content.base),
    mode: shoreshWheelBodyExt.modes.asStrId(content.mode),
    roots: content.roots,
    binyanim: content.binyanim.map(binyanim.nameOf),
    tenses: content.tenses.map(tenses.nameOf),
    rounds: content.play_settings.rounds,
    tries: content.play_settings.tries,
    showEnglish: content.play_settings.show_english,
  }),
});
