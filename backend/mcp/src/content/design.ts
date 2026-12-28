// What the types that are drawn on the stage share: a theme, a background, texts and pictures, instructions.
import * as z from "zod/v4";
import type { Audio, DesignBaseContent, GroupsDesignSticker } from "../../../../frontend/src/contract/index";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { BACKGROUND_FIELDS, elementSchema, readBackgrounds, readElement, writeBackgrounds, writeElements } from "./elements";
import { COMMON_FIELDS, readAssist, writeAssist } from "./kind";

const MOST_ELEMENTS = 60;

export const DESIGN_FIELDS = {
  ...COMMON_FIELDS,
  ...BACKGROUND_FIELDS,
  elements: z.array(elementSchema).max(MOST_ELEMENTS).optional(),
};
export type DesignInput = z.infer<z.ZodObject<typeof DESIGN_FIELDS>>;

/** A new activity starts empty, without the editor's "Shalom". */
export async function writeDesign(base: DesignBaseContent, input: DesignInput, isNew: boolean): Promise<void> {
  if (isNew) base.stickers = [];
  base.instructions = await writeAssist(base.instructions, "instructions", input);
  base.feedback = await writeAssist(base.feedback, "feedback", input);
  base.backgrounds = writeBackgrounds(base.backgrounds, input);
  if (input.elements !== undefined) base.stickers = await writeElements(input.elements, base.stickers, base.theme);
}

export async function readDesign(base: DesignBaseContent): Promise<{ readonly elements: readonly object[] }> {
  return {
    ...readAssist("instructions", base.instructions),
    ...readAssist("feedback", base.feedback),
    ...readBackgrounds(base.backgrounds),
    elements: await Promise.all(base.stickers.map(readElement)),
  };
}

// ---------- the cover and posters, whose texts and pictures can be heard ----------

export const PAGE_FIELDS = {
  ...DESIGN_FIELDS,
  elements: z.array(z.strictObject({ ...elementSchema.shape, recording: recordingField })).max(MOST_ELEMENTS).optional(),
};
type PageInput = z.infer<z.ZodObject<typeof PAGE_FIELDS>>;

const soundOf = (sticker: GroupsDesignSticker | undefined): Audio | null => {
  if (sticker === undefined || "Embed" in sticker) return null;
  return ("Text" in sticker ? sticker.Text.audio : sticker.Sprite.audio) ?? null;
};

/** The one field without a null for "none". */
function withSound(sticker: GroupsDesignSticker, sound: Audio | null): GroupsDesignSticker {
  if ("Embed" in sticker) return sticker;
  const change = <Part extends { audio?: Audio | undefined }>({ audio: _audio, ...rest }: Part) => ({ ...rest, ...(sound === null ? {} : { audio: sound }) });
  return "Text" in sticker ? { Text: change(sticker.Text) } : { Sprite: change(sticker.Sprite) };
}

export async function writePage(base: DesignBaseContent, input: PageInput, isNew: boolean): Promise<void> {
  await writeDesign(base, input, isNew);
  if (input.elements === undefined) return;
  const recordings = input.elements.map(({ recording }) => recording);
  base.stickers = await Promise.all(base.stickers.map(async (sticker, i) => withSound(sticker, await writeRecording(soundOf(sticker), recordings[i]))));
}

export async function readPage(base: DesignBaseContent): Promise<object> {
  const design = await readDesign(base);
  return { ...design, elements: design.elements.map((element, i) => ({ ...element, ...readRecording(soundOf(base.stickers[i])) })) };
}
