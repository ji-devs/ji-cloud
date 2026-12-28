// Tracing letters, numbers and shapes of Jigzi's own sets.
import * as z from "zod/v4";
import type { BuiltInSet, ItemSource, LetterCase, OutOfOrder, Strictness, TraceItem } from "../../../../frontend/src/contract/index";
import { MAX_ITEMS, tracingBodyExt } from "../../../../frontend/src/lib/module-body/tracing";
import { findGlyph, glyphSetForSource, glyphToItem } from "../../../../frontend/src/module/systems/tracing/glyphs";
import { ToolError } from "../errors";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { MOVING_FIELDS, readMovingDesign, writeMovingDesign } from "./design";
import { defineKind, namesOf } from "./kind";

const SETS = {
  "english-upper": ["English", "Upper"],
  "english-lower": ["English", "Lower"],
  "hebrew-print": ["HebrewPrint", "Upper"],
  "hebrew-cursive": ["HebrewCursive", "Upper"],
  numbers: ["Numbers", "Upper"],
  shapes: ["Shapes", "Upper"],
} as const satisfies Record<string, readonly [BuiltInSet, LetterCase]>;
type SetName = keyof typeof SETS;
export const TRACING_SETS = Object.keys(SETS) as SetName[];

const STRICTNESS = { gentle: "Gentle", medium: "Medium", strict: "Strict" } as const satisfies Record<string, Strictness>;
const OUT_OF_ORDER = { "stop-and-show-start": "StopAndShowStart", "continue-lose-points": "ContinueLosePoints" } as const satisfies Record<string, OutOfOrder>;
const strictness = namesOf<keyof typeof STRICTNESS, Strictness>(STRICTNESS);
const outOfOrder = namesOf<keyof typeof OUT_OF_ORDER, OutOfOrder>(OUT_OF_ORDER);

const glyphSet = (name: SetName) => glyphSetForSource(SETS[name][0], SETS[name][1]);

/** What there is to trace, for the guide. */
export const labelsOf = (name: SetName): string[] => glyphSet(name).glyphs.map(({ label }) => label);

const label = z.string().min(1).max(20);
const characterSchema = z.union([label, z.strictObject({ character: label, recording: recordingField })], "a character of the set, or { character, recording }");
type CharacterInput = z.infer<typeof characterSchema>;
const labelOf = (input: CharacterInput): string => (typeof input === "string" ? input : input.character);

/** One that is there stays (and is taken out of `saved`, so that it's used once), with what a person drew or recorded. In another set, the same letter is another drawing. */
function writeItem(label: string, name: SetName | undefined, saved: TraceItem[], isOtherSet: boolean): TraceItem {
  const glyph = name === undefined ? undefined : findGlyph(glyphSet(name), label);
  const at = saved.findIndex((item) => item.label === label && (!isOtherSet || glyph === undefined || item.strokes.every(({ path }, i) => path === glyph.strokes[i])));
  const [old] = at === -1 ? [] : saved.splice(at, 1);
  if (old !== undefined) return old;
  if (name === undefined) throw new ToolError(`"${label}" isn't among the person's own characters. For others, name the \`set\` too: ${TRACING_SETS.join(", ")}.`);
  if (glyph === undefined) throw new ToolError(`"${label}" isn't in the set ${name}. It has: ${labelsOf(name).join(" ")}`);
  return glyphToItem(glyph, crypto.randomUUID());
}

/** Only English has a case. */
const setOf = (source: ItemSource): SetName | undefined => {
  if (typeof source !== "object" || !("BuiltIn" in source)) return undefined;
  const { set, case: letterCase } = source.BuiltIn;
  return TRACING_SETS.find((name) => SETS[name][0] === set && (set !== "English" || SETS[name][1] === letterCase));
};

const SETTINGS = { showStart: "show_start", showScore: "show_score", studentPicksColor: "student_picks_color", cursors: "unlock_cursors" } as const;

export const tracing = defineKind({
  ext: tracingBodyExt,
  schema: z.strictObject({
    ...MOVING_FIELDS,
    set: z.enum(TRACING_SETS as [SetName, ...SetName[]]).optional(),
    characters: z.array(characterSchema).min(1).max(MAX_ITEMS).optional(),
    strictness: strictness.schema.optional(),
    outOfOrder: outOfOrder.schema.optional(),
    attempts: z.int().min(1).max(20).nullable().optional(),
    passingScore: z.int().min(1).max(100).optional(),
    showStart: z.boolean().optional(),
    showScore: z.boolean().optional(),
    studentPicksColor: z.boolean().optional(),
    cursors: z.boolean().optional(),
  }),
  modeOf: () => null,
  apply: async (content, input, isNew) => {
    await writeMovingDesign(content.base, input, isNew);
    if (isNew && input.characters === undefined) throw new ToolError("`characters` is missing: the letters, numbers or shapes to trace, one after another.");
    const characters: readonly CharacterInput[] | undefined = input.characters ?? (input.set === undefined ? undefined : content.items.map(({ label }) => label));
    if (characters !== undefined) {
      const before = setOf(content.source);
      const name = input.set ?? (isNew ? undefined : before);
      if (isNew && name === undefined) throw new ToolError(`Name the \`set\` too: ${TRACING_SETS.join(", ")}.`);
      const isOtherSet = !isNew && before !== undefined && name !== before;
      const saved = [...content.items];
      const items = characters.map((character) => writeItem(labelOf(character), name, saved, isOtherSet));
      content.items = await Promise.all(
        items.map(async (item, i) => {
          const character = characters[i];
          return typeof character === "object" ? { ...item, audio: await writeRecording(item.audio, character.recording) } : item;
        }),
      );
      if (name !== undefined) {
        const [set, letterCase] = SETS[name];
        content.source = { BuiltIn: { set, case: letterCase } };
      }
      content.selection = "Pick";
    }
    const settings = content.play_settings;
    if (input.strictness !== undefined) settings.strictness = STRICTNESS[input.strictness];
    if (input.outOfOrder !== undefined) settings.out_of_order = OUT_OF_ORDER[input.outOfOrder];
    if (input.attempts !== undefined) settings.attempts = input.attempts === null ? "Unlimited" : { Limited: input.attempts };
    if (input.passingScore !== undefined) settings.passing_score = input.passingScore;
    for (const [name, saved] of Object.entries(SETTINGS) as [keyof typeof SETTINGS, (typeof SETTINGS)[keyof typeof SETTINGS]][]) settings[saved] = input[name] ?? settings[saved];
  },
  read: async ({ base, source, items, play_settings }) => ({
    ...(await readMovingDesign(base)),
    set: setOf(source) ?? "the person's own",
    characters: items.map(({ label, audio }): CharacterInput => (audio === null ? label : { character: label, ...readRecording(audio) })),
    strictness: strictness.name(play_settings.strictness),
    outOfOrder: outOfOrder.name(play_settings.out_of_order),
    attempts: play_settings.attempts === "Unlimited" ? null : play_settings.attempts.Limited,
    passingScore: play_settings.passing_score,
    ...Object.fromEntries(Object.entries(SETTINGS).map(([name, saved]) => [name, play_settings[saved]])),
  }),
});
