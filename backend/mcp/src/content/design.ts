// What the types that are drawn on the stage share: a theme, a background, texts and pictures, instructions.
import * as z from "zod/v4";
import type { DesignBaseContent } from "../../../../frontend/src/contract/index";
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
  base.instructions = writeAssist(base.instructions, input.instructions);
  base.feedback = writeAssist(base.feedback, input.feedback);
  base.backgrounds = writeBackgrounds(base.backgrounds, input);
  if (input.elements !== undefined) base.stickers = await writeElements(input.elements, base.stickers, base.theme);
}

export async function readDesign(base: DesignBaseContent): Promise<object> {
  return {
    ...readAssist("instructions", base.instructions),
    ...readAssist("feedback", base.feedback),
    ...readBackgrounds(base.backgrounds),
    elements: await Promise.all(base.stickers.map(readElement)),
  };
}
