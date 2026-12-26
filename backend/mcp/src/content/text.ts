// Text on the stage: plain lines and a style, and the text editor's JSON that activities save.
import { isDeepStrictEqual } from "node:util";
import * as z from "zod/v4";
import type { Text, ThemeId, WysiwygAlign, WysiwygElement, WysiwygElementType, WysiwygLeaf } from "../../../../frontend/src/contract/index";
import { parseWysiwygValue, type WysiwygValue } from "../../../../frontend/src/contract/wire/wysiwyg";
import { themeConfig } from "../../../../frontend/src/lib/themes";
import { STAGE } from "./stage";

const STYLES = { title: "H1", heading: "H2", text: "P1", small: "P2" } as const satisfies Record<string, WysiwygElementType>;
type Style = keyof typeof STYLES;
const ALIGNS = { left: "Left", center: "Center", right: "Right" } as const satisfies Record<string, WysiwygAlign>;
const BOLD = 700;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a color such as #1A2B3C");

export const TEXT_FIELDS = {
  text: z.string().max(5_000).optional(),
  style: z.enum(["title", "heading", "text", "small"]).optional(),
  fontSize: z.number().min(10).max(400).optional(),
  color: color.optional(),
  highlight: color.nullable().optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  maxWidth: z.number().min(50).max(STAGE.width).optional(),
};
export type TextInput = z.infer<z.ZodObject<typeof TEXT_FIELDS>>;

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

/** A part of a text in its new look. Parts that a person made different stay different in what isn't named. */
function restyle(saved: WysiwygLeaf, input: TextInput): WysiwygLeaf {
  const leaf = { ...saved };
  if (input.style !== undefined) leaf.element = STYLES[input.style];
  // A size that was set by hand belongs to the old style
  if (input.style !== undefined && input.fontSize === undefined) delete leaf.fontSize;
  if (input.fontSize !== undefined) leaf.fontSize = input.fontSize;
  if (input.color !== undefined) leaf.color = savedColor(input.color);
  if (input.highlight === null) delete leaf.highlightColor;
  else if (input.highlight !== undefined) leaf.highlightColor = savedColor(input.highlight);
  if (input.bold === true) leaf.weight = BOLD;
  else if (input.bold === false) delete leaf.weight;
  for (const mark of ["italic", "underline"] as const) {
    if (input[mark] === true) leaf[mark] = true;
    else if (input[mark] === false) delete leaf[mark];
  }
  return leaf;
}

/** The saved text with the given changes. `value` is the text so far, or null for a new one. */
export function writeText(value: string | null, input: TextInput, theme: ThemeId): string {
  if (value !== null && MARKS.every((name) => input[name] === undefined)) return value;
  const before = value === null ? empty() : parse(value);
  const old = linesOf(before);
  const isResized = [input.style, input.fontSize, input.maxWidth].some((field) => field !== undefined);

  const write = (saved: WysiwygElement, isNew: boolean): WysiwygElement[] => {
    const children = saved.children.map((leaf) => restyle(leaf, input));
    const line: WysiwygElement = { ...saved, children, ...(input.align === undefined ? {} : { align: ALIGNS[input.align] }) };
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
  return JSON.stringify({ ...before, content } satisfies WysiwygValue);
}

const keyOf = <K extends string, V>(table: Readonly<Record<K, V>>, value: V | undefined): K | undefined => (Object.keys(table) as K[]).find((key) => table[key] === value);

/** Whether some part of a text looks different from the first. */
function isMixed({ content }: WysiwygValue): boolean {
  const looks = content.flatMap(({ children, align }) => children.map(({ text: _text, ...look }) => ({ ...look, align })));
  return looks.some((look) => !isDeepStrictEqual(look, looks[0]));
}

/** What the first part of a text looks like, for the AI app. */
export function readText(text: Text): Omit<TextInput, "maxWidth"> & { readonly hasOtherFormatting?: boolean } {
  const value = parse(text.value);
  const [first] = value.content;
  const leaf = first?.children[0] ?? {};
  const style: Style | undefined = keyOf(STYLES, leaf.element);
  const align = keyOf(ALIGNS, first?.align);
  const hex = (saved: string | undefined): string | undefined => saved?.slice(0, 7);
  return {
    text: linesOf(value).join("\n"),
    ...(style === undefined ? {} : { style }),
    ...(leaf.fontSize ? { fontSize: leaf.fontSize } : {}),
    ...(leaf.color ? { color: hex(leaf.color) } : {}),
    ...(leaf.highlightColor ? { highlight: hex(leaf.highlightColor) } : {}),
    ...(align === undefined ? {} : { align }),
    ...(leaf.weight !== undefined && leaf.weight >= BOLD ? { bold: true } : {}),
    ...(leaf.italic ? { italic: true } : {}),
    ...(leaf.underline ? { underline: true } : {}),
    ...(isMixed(value) ? { hasOtherFormatting: true } : {}),
  };
}
