// What every type of activity gives: what an app may write, and how that becomes the saved activity and back.
import * as z from "zod/v4";
import type { Body, ModuleAssist, ModuleKind, ThemeId } from "../../../../frontend/src/contract/index";
import type { BodyExt } from "../../../../frontend/src/lib/module-body/body";
import { themeConfig, THEME_ID_STR, THEME_IDS } from "../../../../frontend/src/lib/themes";
import { ToolError } from "../errors";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { onlyChanges } from "./changes";
import type { JigAround } from "./links";

export interface ActivityType {
  readonly kind: ModuleKind;
  readonly schema: z.ZodType;
  create(content: unknown, theme: ThemeId, jig?: JigAround): Promise<Body>;
  update(body: Body, content: unknown, jig?: JigAround): Promise<Body>;
  /** What an app reads. It can send any part of it back in a change: what is the same there counts as not named. */
  read(body: Body, jig?: JigAround): Promise<object>;
  /** Whether a student can play it. The editor asks the same before publishing. */
  isComplete(body: Body): boolean;
}

/** One type of activity. `apply` changes what the input names and leaves the rest. */
interface KindParts<Raw extends { content: object | null }, Mode, Step, Input> {
  readonly ext: BodyExt<Raw, Mode, Step>;
  readonly schema: z.ZodType<Input>;
  /** The mode of a new activity. */
  modeOf(input: Input): Mode;
  apply(content: NonNullable<Raw["content"]>, input: Input, isNew: boolean, jig: JigAround): Promise<void>;
  read(content: NonNullable<Raw["content"]>, jig: JigAround): Promise<object>;
}

const ALONE: JigAround = { modules: [] };

function parseInput<Input>(schema: z.ZodType<Input>, content: unknown): Input {
  const parsed = schema.safeParse(content);
  if (parsed.success) return parsed.data;
  throw new ToolError(`The content isn't right:\n${z.prettifyError(parsed.error)}\nget_guide explains the content of each type.`);
}

export function defineKind<Raw extends { content: object | null }, Mode, Step, Input extends { theme?: string | undefined }>(
  kind: KindParts<Raw, Mode, Step, Input>,
): ActivityType {
  const { ext } = kind;
  const rawOf = (body: Body): Raw => {
    const raw = ext.tryFromBody(body);
    if (!raw.ok) throw new Error(raw.error);
    return structuredClone(raw.value);
  };
  const write = async (raw: Raw, input: Input, isNew: boolean, jig: JigAround): Promise<Body> => {
    if (raw.content === null) throw new Error("an activity without content");
    if (input.theme !== undefined) ext.setTheme(raw, parseTheme(input.theme));
    await kind.apply(raw.content, input, isNew, jig);
    // Every step but the preview, so that the editor lets the person go to any of them
    ext.setEditorStateStepsCompleted(raw, ext.steps.list.filter((step) => step !== ext.steps.preview));
    return ext.asBody(raw);
  };
  const read = async (body: Body, jig: JigAround = ALONE): Promise<object> => {
    const raw = rawOf(body);
    const theme = ext.getTheme(raw);
    if (raw.content === null) return { empty: true };
    return { ...(theme === undefined ? {} : { theme: THEME_ID_STR[theme] }), ...(await kind.read(raw.content, jig)) };
  };
  return {
    kind: ext.kind,
    schema: kind.schema,
    create: async (content, theme, jig = ALONE) => {
      const input = parseInput(kind.schema, content);
      return write(ext.newWithModeAndTheme(kind.modeOf(input), theme), input, true, jig);
    },
    update: async (body, content, jig = ALONE) => {
      const raw = rawOf(body);
      const input = parseInput(kind.schema, raw.content === null ? content : onlyChanges(content, await read(body, jig)));
      return raw.content === null ? write(ext.newWithModeAndTheme(kind.modeOf(input), ext.getTheme(raw) ?? "Blank"), input, true, jig) : write(raw, input, false, jig);
    },
    read,
    isComplete: (body) => ext.isComplete(rawOf(body)),
  };
}

// ---------- parts that types share ----------

export const COMMON_FIELDS = {
  theme: z.string().optional(),
  instructions: z.string().max(500).optional(),
  instructionsRecording: recordingField,
  feedback: z.string().max(500).optional(),
  feedbackRecording: recordingField,
};
type AssistInput = z.infer<z.ZodObject<typeof COMMON_FIELDS>>;

export function parseTheme(name: string): ThemeId {
  const found = THEME_IDS.find((id) => THEME_ID_STR[id] === name || id === name || themeConfig(id).label.en.toLowerCase() === name.toLowerCase());
  if (found === undefined) throw new ToolError(`There is no theme "${name}". get_guide("themes") lists them.`);
  return found;
}

/** The instructions, or the feedback, with the recording of them. */
export async function writeAssist(saved: ModuleAssist, name: "instructions" | "feedback", input: Omit<AssistInput, "theme">): Promise<ModuleAssist> {
  const [text, recording] = [input[name], input[`${name}Recording`]];
  const isSameText = text === undefined || text === (saved.text ?? "");
  if (isSameText && recording === undefined) return saved;
  return { ...saved, text: isSameText ? saved.text : text === "" ? null : text, audio: await writeRecording(saved.audio ?? null, recording, isSameText) };
}

/** Names what there is of `assist`. */
export function readAssist(name: "instructions" | "feedback", { text, audio }: ModuleAssist): object {
  return { ...(text ? { [name]: text } : {}), ...readRecording(audio, `${name}Recording`) };
}

/** An enum of the app's words for the saved ones. */
export const namesOf = <Name extends string, Saved>(table: Readonly<Record<Name, Saved>>) => ({
  schema: z.enum(Object.keys(table) as [Name, ...Name[]]),
  name: (saved: Saved): Name | undefined => (Object.keys(table) as Name[]).find((name) => table[name] === saved),
});

/** The modes of a kind by the names that addresses and exports use, such as "teach-a-word". */
export function modeNames<Mode extends string>(modes: { readonly list: readonly Mode[]; asStrId(mode: Mode): string }) {
  const names = modes.list.map((mode) => modes.asStrId(mode));
  const [first = "", ...rest] = names;
  return {
    schema: z.enum([first, ...rest]),
    mode: (name: string | undefined, otherwise: Mode): Mode => modes.list.find((mode) => modes.asStrId(mode) === name) ?? otherwise,
  };
}

export const seconds = z.int().min(0).max(36_000);
