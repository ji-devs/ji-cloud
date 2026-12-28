// The theme styles of a card: CSS values that name the theme's custom properties, and the media paths of its back.
//
// Owns: elements/src/module/_groups/cards/helpers.ts. The properties (--theme-<id>-cards-*) are set on <html> by
// ui/styles/theme-vars.ts.
// Consumers: groups/cards/edit (add-pair, card), groups/cards/play (card, empty).
// Cases: helpers.test.ts.
import type { Side } from "./lookup";

export function cardBackFullPath(theme: string): string {
  return `theme/${theme}/card-back.png`;
}

/**
 * The style of the card itself, not of its content: "none" is a plain white card that still takes its font from the
 * theme.
 */
export type StyleKind = "theme" | "none" | "dragging";

export type Effect = "positive" | "negative" | null;

/** A mode's id string (ModeExt::as_str_id); only "lettering" changes a style here. */
export type ModeId = string;

function fontFamily(theme: string, mode: ModeId, side: Side): string {
  if (mode !== "lettering") return `var(--theme-${theme}-cards-font-family)`;
  return `var(--theme-${theme}-cards-font-family-lettering-${side})`;
}

function fill(theme: string, part: "border" | "fill", opacity: number): string {
  return opacity === 1
    ? `var(--theme-${theme}-cards-${part}-color)`
    : `rgb(var(--theme-${theme}-cards-${part}-color-var), ${opacity})`;
}

/** The inline style of an empty card slot (helpers.ts:35). */
export function getEmptyStyle(theme: string, active: boolean, bgOpacity = 1): Record<string, string> {
  return {
    "--color": `var(--theme-${theme}-cards-color)`,
    "border-color": `var(--theme-${theme}-cards-border-color)`,
    "background-color": fill(theme, active ? "border" : "fill", bgOpacity),
  };
}

/** The inline style of a card face (helpers.ts:55). */
export function getContentStyle(
  styleKind: StyleKind,
  theme: string,
  mode: ModeId,
  side: Side,
  bgOpacity = 1,
): Record<string, string> {
  const border =
    styleKind === "dragging"
      ? "#1160fb"
      : styleKind === "none"
        ? "transparent"
        : `var(--theme-${theme}-cards-border-color)`;
  return {
    "--color": `var(--theme-${theme}-cards-color)`,
    "border-color": border,
    "background-color": styleKind === "none" ? "white" : fill(theme, "fill", bgOpacity),
    "--font-family": fontFamily(theme, mode, side),
  };
}

export interface ContentStyleColors {
  color: string;
  borderColor: string;
  borderColorLight: string;
  backgroundColor: string;
}

/** The colours of an editor card; border and background are bare components for rgb(), hsl() (helpers.ts:106). */
export function getContentStyleColors(theme: string): ContentStyleColors {
  return {
    color: `var(--theme-${theme}-cards-color)`,
    borderColor: `var(--theme-${theme}-cards-border-color-var)`,
    borderColorLight: `var(--theme-${theme}-cards-border-color-light-hsl)`,
    backgroundColor: `var(--theme-${theme}-cards-fill-color-var)`,
  };
}

/** getContentStyleColors plus the font family of the card's side (helpers.ts:83). */
export function getContentStyleConfig(theme: string, mode: ModeId, side: Side): ContentStyleColors & { fontFamily: string } {
  return { ...getContentStyleColors(theme), fontFamily: fontFamily(theme, mode, side) };
}
