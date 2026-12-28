// Texts and pictures on the stage, and what stands behind them.
import * as z from "zod/v4";
import type { Backgrounds, GroupsDesignSticker, Image, Sprite, Text, ThemeId } from "../../../../frontend/src/contract/index";
import { hexToRgba8, rgba8ToHex } from "../../../../frontend/src/lib/colors";
import { identityTransform } from "../../../../frontend/src/lib/module-body/body";
import { textFromValue } from "../../../../frontend/src/lib/module-body/design";
import { ToolError } from "../errors";
import { imageRef, imageSize, parseImageRef } from "../images";
import { PLACE_FIELDS, readPlace, STAGE, withScale, writePlace } from "./stage";
import { readText, TEXT_FIELDS, writeText } from "./text";

export const elementSchema = z.strictObject({
  from: z.int().min(0).optional(),
  ...PLACE_FIELDS,
  ...TEXT_FIELDS,
  image: z.string().optional(),
  width: z.number().min(10).max(2 * STAGE.width).optional(),
  height: z.number().min(10).max(2 * STAGE.height).optional(),
  flip: z.boolean().optional(),
  flipVertical: z.boolean().optional(),
  removeWhite: z.boolean().optional(),
});
export type ElementInput = z.infer<typeof elementSchema>;

/** The largest a picture is when the app doesn't say. */
const DEFAULT_IMAGE = { width: 500, height: 500 } as const;

const newSprite = (image: Image): Sprite => ({
  image,
  transform: identityTransform(),
  effects: [],
  flip_horizontal: false,
  flip_vertical: false,
  hover_animation: null,
  hidden: null,
});

async function scaleFor(image: Image, input: Pick<ElementInput, "width" | "height">): Promise<number> {
  const [width, height] = await imageSize(image);
  // Pictures keep their shape: with a width and a height, the picture fits inside.
  const box = input.width === undefined && input.height === undefined ? DEFAULT_IMAGE : input;
  return Math.min((box.width ?? Infinity) / width, (box.height ?? Infinity) / height);
}

/** What stays when a picture takes the place of a text, or a text that of a picture: where it is, how it moves and what a click does. */
function keptOf({ transform, hover_animation, hidden, link, audio }: Sprite | Text): Omit<Text, "value"> {
  const { translation, rotation } = transform;
  return { transform: { ...identityTransform(), translation, rotation }, hover_animation, hidden, ...(link === undefined ? {} : { link }), ...(audio === undefined ? {} : { audio }) };
}

async function writeSprite(input: ElementInput, saved: Sprite | undefined, text: Text | undefined): Promise<Sprite> {
  const image = input.image === undefined ? undefined : parseImageRef(input.image);
  const sprite = saved ?? { ...newSprite(image ?? noContent()), ...(text === undefined ? {} : keptOf(text)) };
  const isNew = image !== undefined && (saved === undefined || imageRef(image) !== imageRef(saved.image));
  let transform = writePlace(sprite.transform, input);
  if (isNew && saved !== undefined && input.width === undefined && input.height === undefined) {
    // Another picture in the place of the old one is as large as that was
    const [[oldWidth, oldHeight], [scaleX, scaleY]] = [await imageSize(saved.image), saved.transform.scale];
    transform = withScale(transform, await scaleFor(image, { width: oldWidth * scaleX, height: oldHeight * scaleY }));
  } else if (isNew || input.width !== undefined || input.height !== undefined) {
    transform = withScale(transform, await scaleFor(image ?? sprite.image, input));
  }
  return {
    ...sprite,
    image: image ?? sprite.image,
    transform,
    flip_horizontal: input.flip ?? sprite.flip_horizontal,
    flip_vertical: input.flipVertical ?? sprite.flip_vertical,
    effects: input.removeWhite === undefined ? sprite.effects : input.removeWhite ? ["remove_white"] : [],
  };
}

function noContent(): never {
  throw new ToolError("Each element needs either `text` or `image` (or `from`, for one that is there already).");
}

/** An item that is there already, by its number. */
export function savedAt<T>(saved: readonly T[], from: number | undefined, what: string): T | undefined {
  if (from === undefined) return undefined;
  const found = saved[from];
  if (found === undefined) throw new ToolError(`There is no ${what} with \`from\`: ${from}. Read the activity again with get_activity.`);
  return found;
}

export async function writeElement(input: ElementInput, saved: GroupsDesignSticker | undefined, theme: ThemeId): Promise<GroupsDesignSticker> {
  const isText = input.text !== undefined || input.parts !== undefined;
  if (isText && input.image !== undefined) throw new ToolError("An element is a text or an image, not both. Use two elements.");
  if (saved !== undefined && "Embed" in saved) return { Embed: { ...saved.Embed, transform: writePlace(saved.Embed.transform, input) } };
  const sprite = saved !== undefined && "Sprite" in saved ? saved.Sprite : undefined;
  const old = saved !== undefined && "Text" in saved ? saved.Text : undefined;
  if (input.image !== undefined || (!isText && sprite !== undefined)) return { Sprite: await writeSprite(input, sprite, old) };
  if (!isText && old === undefined) return noContent();
  const text = old ?? { ...textFromValue(""), ...(sprite === undefined ? {} : keptOf(sprite)) };
  return { Text: { ...text, value: writeText(old?.value ?? null, input, theme), transform: writePlace(text.transform, input) } };
}

export const writeElements = (inputs: readonly ElementInput[], saved: readonly GroupsDesignSticker[], theme: ThemeId): Promise<GroupsDesignSticker[]> =>
  Promise.all(inputs.map((input) => writeElement(input, savedAt(saved, input.from, "element"), theme)));

/** An element as the app sees it. `from` is its number, to keep it in a change. */
export async function readElement(sticker: GroupsDesignSticker, from: number): Promise<object> {
  if ("Text" in sticker) return { from, ...readText(sticker.Text), ...readPlace(sticker.Text.transform) };
  if ("Embed" in sticker) return { from, embed: true, ...readPlace(sticker.Embed.transform) };
  const { image, transform, flip_horizontal, flip_vertical, effects } = sticker.Sprite;
  // One that doesn't load any more has no size
  const size = await imageSize(image).catch(() => undefined);
  return {
    from,
    image: imageRef(image),
    ...readPlace(transform),
    ...(size === undefined ? {} : { width: Math.round(size[0] * transform.scale[0]), height: Math.round(size[1] * transform.scale[1]) }),
    ...(flip_horizontal ? { flip: true } : {}),
    ...(flip_vertical ? { flipVertical: true } : {}),
    ...(effects.includes("remove_white") ? { removeWhite: true } : {}),
  };
}

export const readElements = (stickers: readonly GroupsDesignSticker[]): Promise<object[]> => Promise.all(stickers.map(readElement));

// ---------- behind the elements ----------

export const BACKGROUND_FIELDS = {
  background: z.string().nullable().optional(),
  overlay: z.string().nullable().optional(),
};
export type BackgroundInput = z.infer<z.ZodObject<typeof BACKGROUND_FIELDS>>;

type Layer = Backgrounds["layer_1"];
const HEX = /^#[0-9a-fA-F]{6}$/;

/** A colour, or a picture that fills the stage; null for the theme's own background. */
export function writeLayer(layer: string | null): Layer {
  if (layer === null) return null;
  return HEX.test(layer) ? { Color: hexToRgba8(layer) } : { Image: parseImageRef(layer) };
}

export function readLayer(layer: Layer): string | null {
  if (layer === null) return null;
  if ("Image" in layer) return imageRef(layer.Image);
  return layer.Color === null ? null : rgba8ToHex(layer.Color).slice(0, 7);
}

export function writeBackgrounds(backgrounds: Backgrounds, { background, overlay }: BackgroundInput): Backgrounds {
  return {
    layer_1: background === undefined ? backgrounds.layer_1 : writeLayer(background),
    layer_2: overlay === undefined ? backgrounds.layer_2 : writeLayer(overlay),
  };
}

export const readBackgrounds = ({ layer_1, layer_2 }: Backgrounds) => ({
  background: readLayer(layer_1),
  ...(layer_2 === null ? {} : { overlay: readLayer(layer_2) }),
});
