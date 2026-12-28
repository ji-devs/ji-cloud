// What the types that are drawn on the stage share: a theme, a background, texts and pictures, instructions.
import * as z from "zod/v4";
import type { AfterLink, CoverContent, DesignBaseContent, GroupsDesignSticker, HoverAnimation, PosterContent, ShowHideAnimation, Sprite, StickerHidden, Text } from "../../../../frontend/src/contract/index";
import { ToolError } from "../errors";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { BACKGROUND_FIELDS, elementSchema, readBackgrounds, readElement, writeBackgrounds, writeElements } from "./elements";
import { COMMON_FIELDS, namesOf, readAssist, writeAssist } from "./kind";
import { readLink, writeLink, type JigAround } from "./links";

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

// ---------- texts and pictures that move, on the cover, posters and Tracing ----------

const HOVERS = { grow: "Grow", tilt: "Tilt", buzz: "Buzz" } as const satisfies Record<string, HoverAnimation>;
const EXITS = { disappear: "Appear", "exit-top": "FadeInTop", "exit-bottom": "FadeInBottom", "exit-left": "FadeInLeft", "exit-right": "FadeInRight" } as const satisfies Record<string, ShowHideAnimation>;
const ENTRIES = { appear: "Appear", "enter-top": "FadeInTop", "enter-bottom": "FadeInBottom", "enter-left": "FadeInLeft", "enter-right": "FadeInRight" } as const satisfies Record<string, ShowHideAnimation>;
const hovers = namesOf<keyof typeof HOVERS, HoverAnimation>(HOVERS);
const exits = namesOf<keyof typeof EXITS, ShowHideAnimation>(EXITS);
const entries = namesOf<keyof typeof ENTRIES, ShowHideAnimation>(ENTRIES);

const movingSchema = z.strictObject({
  ...elementSchema.shape,
  hover: hovers.schema.nullable().optional(),
  hideOnClick: exits.schema.nullable().optional(),
  showOnClick: entries.schema.nullable().optional(),
});
type MovingInput = z.infer<typeof movingSchema>;

export const MOVING_FIELDS = { ...DESIGN_FIELDS, elements: z.array(movingSchema).max(MOST_ELEMENTS).optional() };
type MovingDesignInput = z.infer<z.ZodObject<typeof MOVING_FIELDS>>;

type Part = Pick<Sprite | Text, "hidden" | "hover_animation" | "link" | "audio">;

const partOf = (sticker: GroupsDesignSticker | undefined): Part | undefined =>
  sticker === undefined || "Embed" in sticker ? undefined : "Text" in sticker ? sticker.Text : sticker.Sprite;

/** The sticker with other effects. The two fields that have no null for "none" go when they are left out. */
function withEffects(sticker: GroupsDesignSticker, { link, audio, ...effects }: Part): GroupsDesignSticker {
  if ("Embed" in sticker) return sticker;
  const change = <Saved extends Part>({ link: _link, audio: _audio, ...rest }: Saved) => ({ ...rest, ...effects, ...(link === undefined ? {} : { link }), ...(audio === undefined ? {} : { audio }) });
  return "Text" in sticker ? { Text: change(sticker.Text) } : { Sprite: change(sticker.Sprite) };
}

/** What a click on an element can do. It does one of them. */
const CLICKS = ["link", "hideOnClick", "showOnClick"] as const;
type ClickInput = { readonly from?: number | undefined } & { readonly [Name in (typeof CLICKS)[number]]?: string | null | undefined };

/**
 * What a click does already goes only when the app says so with null. An app that sends it back beside something new looks
 * the same here as one that left it out (`onlyChanges`), so replacing it would lose it without a word.
 */
function checkClick({ link, hidden }: Pick<Part, "link" | "hidden">, input: ClickInput): void {
  const [added, another] = CLICKS.filter((name) => input[name] != null);
  if (added === undefined) return;
  if (another !== undefined) throw new ToolError(`A click on an element does one thing: give it \`${added}\` or \`${another}\`, not both. Use two elements.`);
  const has = { link: link !== undefined, hideOnClick: hidden !== null && "OnClick" in hidden, showOnClick: hidden !== null && "UntilClick" in hidden };
  const lost = CLICKS.find((name) => name !== added && has[name] && input[name] !== null);
  if (lost === undefined) return;
  throw new ToolError(
    `The element with \`from\`: ${String(input.from)} already has \`${lost}\`, and a click does one thing. To replace that, send \`${lost}\`: null together with \`${added}\`. To keep it, leave \`${added}\` out, or use two elements.`,
  );
}

function hiddenAfter(saved: StickerHidden | null, { hideOnClick, showOnClick }: MovingInput): StickerHidden | null {
  if (hideOnClick != null) return { OnClick: EXITS[hideOnClick] };
  if (showOnClick != null) return { UntilClick: ENTRIES[showOnClick] };
  const isTakenAway = saved !== null && ("OnClick" in saved ? hideOnClick : showOnClick) === null;
  return isTakenAway ? null : saved;
}

const move = (part: Part, input: MovingInput): Part => ({
  ...part,
  hover_animation: input.hover === undefined ? part.hover_animation : input.hover === null ? null : HOVERS[input.hover],
  hidden: hiddenAfter(part.hidden, input),
});

/** Changes each element of `base` with what the app said about it. They are in the same order. */
async function changeElements<Input>(base: DesignBaseContent, inputs: readonly Input[] | undefined, change: (part: Part, input: Input) => Part | Promise<Part>): Promise<void> {
  if (inputs === undefined) return;
  base.stickers = await Promise.all(
    base.stickers.map(async (sticker, i) => {
      const [part, input] = [partOf(sticker), inputs[i]];
      return part === undefined || input === undefined ? sticker : withEffects(sticker, await change(part, input));
    }),
  );
}

function readMoves(part: Part | undefined): object {
  if (part === undefined) return {};
  const { hover_animation: hover, hidden } = part;
  return {
    ...(hover === null ? {} : { hover: hovers.name(hover) }),
    ...(hidden === null ? {} : "OnClick" in hidden ? { hideOnClick: exits.name(hidden.OnClick) } : { showOnClick: entries.name(hidden.UntilClick) }),
  };
}

export async function writeMovingDesign(base: DesignBaseContent, input: MovingDesignInput, isNew: boolean): Promise<void> {
  await writeDesign(base, input, isNew);
  await changeElements(base, input.elements, (part, element) => {
    // Only what the app can see here and take away: these elements have no `link`
    checkClick({ hidden: part.hidden }, element);
    return move(part, element);
  });
}

export async function readMovingDesign(base: DesignBaseContent): Promise<object> {
  const design = await readDesign(base);
  return { ...design, elements: design.elements.map((element, i) => ({ ...element, ...readMoves(partOf(base.stickers[i])) })) };
}

// ---------- the cover and posters, whose texts and pictures can also be heard, and lead to other activities ----------

const pageElementSchema = z.strictObject({ ...movingSchema.shape, recording: recordingField, link: z.string().nullable().optional() });
type PageElementInput = z.infer<typeof pageElementSchema>;

const AFTER_LINKS = { return: "Return", "carry-on": "CarryOn" } as const satisfies Record<string, AfterLink>;
const afterLinks = namesOf<keyof typeof AFTER_LINKS, AfterLink>(AFTER_LINKS);

export const PAGE_FIELDS = {
  ...DESIGN_FIELDS,
  elements: z.array(pageElementSchema).max(MOST_ELEMENTS).optional(),
  recording: recordingField,
  afterLink: afterLinks.schema.optional(),
};
type PageInput = z.infer<z.ZodObject<typeof PAGE_FIELDS>>;
type PageContent = Pick<CoverContent | PosterContent, "base" | "audio"> & { play_settings: { after_link?: AfterLink } };

/** What a click does. As in the editor: one that hides or shows an element doesn't also lead away, and an element that gets something to click grows. */
async function writeClick(saved: Part, input: PageElementInput, jig: JigAround): Promise<Part> {
  checkClick(saved, input);
  const { hidden, hover_animation } = move(saved, input);
  const audio = (await writeRecording(saved.audio ?? null, input.recording)) ?? undefined;
  const link = input.link === undefined ? saved.link : input.link === null ? undefined : writeLink(input.link, jig);
  const wasClickable = saved.link !== undefined || saved.audio !== undefined;
  const isShown = !wasClickable && (link !== undefined || audio !== undefined) && hidden === null && hover_animation === null && input.hover === undefined;
  return { hover_animation: isShown ? "Grow" : hover_animation, hidden, ...(link === undefined ? {} : { link }), ...(audio === undefined ? {} : { audio }) };
}

export async function writePage(content: PageContent, input: PageInput, isNew: boolean, jig: JigAround): Promise<void> {
  const { base, play_settings } = content;
  await writeDesign(base, input, isNew);
  await changeElements(base, input.elements, (part, element) => writeClick(part, element, jig));
  content.audio = await writeRecording(content.audio, input.recording);
  if (input.afterLink !== undefined) play_settings.after_link = AFTER_LINKS[input.afterLink];
}

export async function readPage({ base, audio, play_settings }: PageContent, jig: JigAround): Promise<object> {
  const design = await readDesign(base);
  const parts = base.stickers.map(partOf);
  return {
    ...design,
    elements: design.elements.map((element, i) => {
      const part = parts[i];
      return { ...element, ...readMoves(part), ...readRecording(part?.audio), ...(part?.link === undefined ? {} : { link: readLink(part.link, jig) }) };
    }),
    ...readRecording(audio),
    ...(parts.some((part) => part?.link !== undefined) ? { afterLink: afterLinks.name(play_settings.after_link ?? "Return") } : {}),
  };
}
