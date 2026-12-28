// Text on the stage: plain lines and a style, and the text editor's JSON that activities save.
import { isDeepStrictEqual } from "node:util";
import * as z from "zod/v4";
import type { Text, ThemeId, WysiwygAlign, WysiwygElement, WysiwygElementType, WysiwygLeaf } from "../../../../frontend/src/contract/index";
import { parseWysiwygValue, type WysiwygValue } from "../../../../frontend/src/contract/wire/wysiwyg";
import { textEditorFontMenu, themeConfig } from "../../../../frontend/src/lib/themes";
import { fontFromCss, fontToCss } from "../../../../frontend/src/module/systems/text/types";
import { ToolError } from "../errors";
import { STAGE } from "./stage";

const STYLES = { title: "H1", heading: "H2", text: "P1", small: "P2" } as const satisfies Record<string, WysiwygElementType>;
const ALIGNS = { left: "Left", center: "Center", right: "Right" } as const satisfies Record<string, WysiwygAlign>;
const BOLD = 700;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a color such as #1A2B3C");

/** What letters look like. null is what the theme gives them. */
const LOOK_FIELDS = {
  style: z.enum(["title", "heading", "text", "small"]).optional(),
  font: z.string().max(200).nullable().optional(),
  fontSize: z.number().min(10).max(400).nullable().optional(),
  color: color.nullable().optional(),
  highlight: color.nullable().optional(),
  align: z.enum(["left", "center", "right"]).nullable().optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
};
type Look = z.infer<z.ZodObject<typeof LOOK_FIELDS>>;

const MOST_LETTERS = 5_000;

export const TEXT_FIELDS = {
  ...LOOK_FIELDS,
  text: z.string().max(MOST_LETTERS).optional(),
  parts: z.array(z.strictObject({ ...LOOK_FIELDS, text: z.string().max(MOST_LETTERS) })).min(1).max(200).optional(),
  boxColor: color.nullable().optional(),
  maxWidth: z.number().min(50).max(STAGE.width).optional(),
};
export type TextInput = z.infer<z.ZodObject<typeof TEXT_FIELDS>>;
type Part = NonNullable<TextInput["parts"]>[number];

const empty = (): WysiwygValue => ({ version: "0.1.0", content: [] });

/** What can't be read counts as no text, as in the players. */
function parse(value: string): WysiwygValue {
  try {
    return parseWysiwygValue(value, empty);
  } catch {
    return empty();
  }
}

const linesOf = (value: WysiwygValue): string[] => value.content.map(({ children }) => children.map(({ text }) => text ?? "").join(""));

/** The words of a saved text, with a line break between its lines. */
export const plainText = ({ value }: Pick<Text, "value">): string => linesOf(parse(value)).join("\n");

/** About how wide a letter is, as a part of the size of the font. Wide enough for the bold fonts of the themes. */
const LETTER_WIDTH = 0.56;

/** Vowels and other marks take no room of their own. */
export const letterCount = (text: string): number => [...text.replace(/\p{M}/gu, "")].length;

/** A text on the stage never breaks its lines by itself, so long ones are broken here. */
export function breakLines(text: string, maxWidth: number, fontSize: number): string[] {
  const most = Math.max(1, Math.floor(maxWidth / (fontSize * LETTER_WIDTH)));
  return text.split("\n").flatMap((line) => {
    const lines = [""];
    for (const word of line.split(" ")) {
      const last = lines.at(-1) ?? "";
      const longer = last === "" ? word : `${last} ${word}`;
      if (last === "" || letterCount(longer) <= most) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  });
}

const sizeOfStyle = (theme: ThemeId, element: WysiwygElementType): number => {
  const { h1, h2, p1, p2 } = themeConfig(theme).textEditor;
  return { H1: h1, H2: h2, P1: p1, P2: p2 }[element].fontSize;
};

const HEX_OPAQUE = "FF";
const savedColor = (hex: string): string => `${hex.toUpperCase()}${HEX_OPAQUE}`;

const MARKS = Object.keys(TEXT_FIELDS) as (keyof TextInput)[];

/** Finds a font by its name: one that the text has already, or one of the editor's menu. */
type FindFont = (name: string) => string;
const fontsOf = ({ content }: WysiwygValue, theme: ThemeId): FindFont => {
  const saved = content.flatMap(({ children }) => children.flatMap(({ font }) => font ?? []));
  return (name) => {
    const same = saved.find((css) => fontFromCss(css) === name);
    if (same !== undefined) return same;
    const found = textEditorFontMenu(theme).find((font) => font.toLowerCase() === name.toLowerCase());
    if (found === undefined) throw new ToolError(`There is no font "${name}". get_guide("fonts") lists them.`);
    return fontToCss(found);
  };
};

/** A part of a text in its new look. Parts that a person made different stay different in what isn't named. */
function restyle(saved: WysiwygLeaf, look: Look, fontOf: FindFont): WysiwygLeaf {
  const leaf = { ...saved };
  if (look.style !== undefined) leaf.element = STYLES[look.style];
  // A size that was set by hand belongs to the old style
  if (look.fontSize === null || (look.style !== undefined && look.fontSize === undefined)) delete leaf.fontSize;
  else if (look.fontSize !== undefined) leaf.fontSize = look.fontSize;
  if (look.color === null) delete leaf.color;
  else if (look.color !== undefined) leaf.color = savedColor(look.color);
  if (look.highlight === null) delete leaf.highlightColor;
  else if (look.highlight !== undefined) leaf.highlightColor = savedColor(look.highlight);
  if (look.font === null) delete leaf.font;
  else if (look.font !== undefined) leaf.font = fontOf(look.font);
  if (look.bold === true) leaf.weight = BOLD;
  else if (look.bold === false) delete leaf.weight;
  for (const mark of ["italic", "underline"] as const) {
    if (look[mark] === true) leaf[mark] = true;
    else if (look[mark] === false) delete leaf[mark];
  }
  return leaf;
}

/** A line to one side; without one it starts where its first letter does. */
function realign({ align: _align, ...line }: WysiwygElement, align: Look["align"]): WysiwygElement {
  if (align === undefined) return _align === undefined ? line : { ...line, align: _align };
  return align === null ? line : { ...line, align: ALIGNS[align] };
}

/** A text whose parts each look their own way. What a part doesn't say is as in the whole text. */
function linesOfParts(parts: readonly Part[], whole: Look, before: WysiwygValue, fontOf: FindFont): WysiwygElement[] {
  const [first] = before.content;
  const { text: _text, ...look } = first?.children[0] ?? {};
  const base = restyle({ element: STYLES.text, ...look }, whole, fontOf);
  const like = realign({ children: [], ...(first?.align === undefined ? {} : { align: first.align }) }, whole.align);
  const lines: WysiwygElement[] = [];
  for (const { text, ...partLook } of parts) {
    const leaf = restyle(base, partLook, fontOf);
    for (const [i, piece] of text.split("\n").entries()) {
      if (i > 0 || lines.length === 0) lines.push(realign({ ...like, children: [] }, partLook.align));
      if (piece !== "") lines.at(-1)?.children.push({ text: piece, ...leaf });
    }
  }
  // A line without letters is as high as the text around it
  for (const { children } of lines) if (children.length === 0) children.push({ text: "", ...base });
  return lines;
}

/** The saved text with the given changes. `value` is the text so far, or null for a new one. */
export function writeText(value: string | null, input: TextInput, theme: ThemeId): string {
  if (value !== null && MARKS.every((name) => input[name] === undefined)) return value;
  const before = value === null ? empty() : parse(value);
  const old = linesOf(before);
  const fontOf = fontsOf(before, theme);
  const { boxColor: savedBox, ...rest } = before;
  const box = input.boxColor === undefined ? savedBox : input.boxColor === null ? undefined : savedColor(input.boxColor);
  const save = (content: WysiwygElement[]): string => JSON.stringify({ ...rest, content, ...(box === undefined ? {} : { boxColor: box }) } satisfies WysiwygValue);
  if (input.parts !== undefined) {
    if (input.text !== undefined && input.text !== input.parts.map(({ text }) => text).join("")) throw new ToolError("`text` and `parts` say different things. Give only `parts` for a text whose parts look different, or only `text`.");
    return save(linesOfParts(input.parts, input, before, fontOf));
  }
  const isResized = [input.style, input.fontSize, input.maxWidth].some((field) => field !== undefined);

  const write = (saved: WysiwygElement, isNew: boolean): WysiwygElement[] => {
    const children = saved.children.map((leaf) => restyle(leaf, input, fontOf));
    const line = realign({ ...saved, children }, input.align);
    const [leaf] = children;
    // A line with parts that look different is left to the person who made it
    if (!(isNew || isResized) || leaf === undefined || children.length > 1) return [line];
    const size = leaf.fontSize ?? sizeOfStyle(theme, leaf.element ?? STYLES.text);
    return breakLines(leaf.text ?? "", input.maxWidth ?? STAGE.width - 2 * STAGE.margin, size).map((text) => ({ ...line, children: [{ ...leaf, text }] }));
  };
  /** A new line looks like the one that was there. */
  const lineLike = (saved: WysiwygElement | undefined, text: string): WysiwygElement => ({ ...saved, children: [{ element: STYLES.text, ...saved?.children[0], text }] });

  const content =
    input.text === undefined
      ? before.content.flatMap((line) => write(line, false))
      : input.text.split("\n").flatMap((text, i) => {
          const same = before.content[old[i] === text ? i : old.indexOf(text)];
          return same === undefined ? write(lineLike(before.content[i] ?? before.content.at(-1), text), true) : write(same, false);
        });
  return save(content);
}

const keyOf = <K extends string, V>(table: Readonly<Record<K, V>>, value: V | undefined): K | undefined => (Object.keys(table) as K[]).find((key) => table[key] === value);

const hex = (saved: string | undefined): string | undefined => saved?.slice(0, 7);

/** What the letters of a leaf look like, with only what the theme doesn't give. */
function lookOf({ element, font, fontSize, color, highlightColor, weight, italic, underline }: WysiwygLeaf, align: WysiwygAlign | undefined): Look {
  const [style, side] = [keyOf(STYLES, element), keyOf(ALIGNS, align)];
  return {
    ...(style === undefined ? {} : { style }),
    ...(font ? { font: fontFromCss(font) } : {}),
    ...(fontSize ? { fontSize } : {}),
    ...(color ? { color: hex(color) } : {}),
    ...(highlightColor ? { highlight: hex(highlightColor) } : {}),
    ...(side === undefined ? {} : { align: side }),
    ...(weight !== undefined && weight >= BOLD ? { bold: true } : {}),
    ...(italic ? { italic: true } : {}),
    ...(underline ? { underline: true } : {}),
  };
}

/** How `look` differs from that of the whole text, so that restyle makes it again. */
function differences(look: Look, whole: Look): Look {
  const isOther = look.style !== undefined && look.style !== whole.style;
  return {
    ...(isOther ? { style: look.style } : {}),
    ...(look.fontSize === whole.fontSize && !(isOther && look.fontSize) ? {} : { fontSize: look.fontSize ?? null }),
    ...(look.font === whole.font ? {} : { font: look.font ?? null }),
    ...(look.color === whole.color ? {} : { color: look.color ?? null }),
    ...(look.highlight === whole.highlight ? {} : { highlight: look.highlight ?? null }),
    ...(look.align === whole.align ? {} : { align: look.align ?? null }),
    ...(look.bold === whole.bold ? {} : { bold: look.bold ?? false }),
    ...(look.italic === whole.italic ? {} : { italic: look.italic ?? false }),
    ...(look.underline === whole.underline ? {} : { underline: look.underline ?? false }),
  };
}

/** The parts of a text that look different from each other. Only one if it all looks the same. */
function partsOf({ content }: WysiwygValue, whole: Look): Part[] {
  const parts: Part[] = [];
  for (const [i, { children, align }] of content.entries()) {
    for (const [j, leaf] of children.entries()) {
      const text = `${i > 0 && j === 0 ? "\n" : ""}${leaf.text ?? ""}`;
      const look = differences(lookOf(leaf, align), whole);
      const last = parts.at(-1);
      const { text: _text, ...lastLook } = last ?? {};
      if (last !== undefined && isDeepStrictEqual(lastLook, look)) last.text += text;
      else parts.push({ text, ...look });
    }
  }
  return parts;
}

/** A text for the AI app: its letters, the look of the first part, and `parts` if others look different. */
export function readText(text: Pick<Text, "value">): TextInput {
  const value = parse(text.value);
  const [first] = value.content;
  const look = lookOf(first?.children[0] ?? {}, first?.align);
  const parts = partsOf(value, look);
  return {
    text: linesOf(value).join("\n"),
    ...look,
    ...(parts.length > 1 ? { parts } : {}),
    ...(value.boxColor ? { boxColor: hex(value.boxColor) } : {}),
  };
}
