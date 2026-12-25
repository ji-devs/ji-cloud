// The inline styles of a paragraph and of a text run, for the editor and the output renderer alike.
//
// Owns: getElementStyles and getLeafStyles of elements/src/core/wysiwyg/styles.ts:41-62.
// Consumers: ./slate (React style names), ./wysiwyg-output-renderer.tsx (CSS names).
// Not here: TAB_SIZE and getLeafProps (styles.ts:40,64-67), which did nothing (PB-Q-text-22).
// Cases: wysiwyg-output-renderer.test.tsx against contract/wire/fixtures/wysiwyg.json.
import type { WysiwygElement, WysiwygLeaf } from "../../../contract/index";

export interface ParagraphStyles {
  textAlign?: "center" | "right";
}

export interface RunStyles {
  textDecoration?: string;
  fontStyle?: string;
  fontSize?: string;
  color?: string;
  backgroundColor?: string;
  fontFamily?: string;
  fontWeight?: number;
}

// Legacy behavior: elements/src/core/wysiwyg/styles.ts:44-45 (PB-Q-text-21): Left has no style, so a Hebrew paragraph
// (dir="auto") is on the right while "align left" is the active button.
export function paragraphStyles(element: Pick<WysiwygElement, "align">): ParagraphStyles {
  if (element.align === "Center") return { textAlign: "center" };
  if (element.align === "Right") return { textAlign: "right" };
  return {};
}

// Legacy behavior: elements/src/core/wysiwyg/styles.ts:55 (PB-Q-text-11): a size of 0 is stored but counts as none here.
export function runStyles(leaf: WysiwygLeaf): RunStyles {
  const styles: RunStyles = {};
  if (leaf.underline) styles.textDecoration = "underline";
  if (leaf.italic) styles.fontStyle = "italic";
  if (leaf.fontSize) styles.fontSize = `${leaf.fontSize}rem`;
  if (leaf.color) styles.color = leaf.color;
  if (leaf.highlightColor) styles.backgroundColor = leaf.highlightColor;
  if (leaf.font) styles.fontFamily = leaf.font;
  if (leaf.weight) styles.fontWeight = leaf.weight;
  return styles;
}
