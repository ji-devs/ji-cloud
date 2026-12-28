// Colour text and values (frontend/apps/crates/utils/src/colors.rs).
//
// Owns: the "#RRGGBBAA" text the bodies and the colour pickers exchange. Consumers: backgrounds, colour select, themes.
// Cases: colors.test.ts.
import { expectOkJi, panic } from "./crash";
import type { Rgba8 } from "./themes";

export type { Rgba8 };

const STR_INVALID_COLOR = "Invalid color";

/** u8::from_str_radix(&hex[from..=from + 1], 16).expect_ji. */
function channel(hex: string, from: number): number {
  // A string slice out of range panics in the release target too, before the parse.
  if (hex.length < from + 2) return panic(`byte index ${from + 1} is out of bounds of \`${hex}\``);
  const text = hex.slice(from, from + 2);
  // from_str_radix also reads a leading "+".
  const ok = /^(?:[0-9a-f]{2}|\+[0-9a-f])$/i.test(text);
  return expectOkJi(ok ? { ok: true, value: parseInt(text, 16) } : { ok: false, error: "invalid digit found in string" }, STR_INVALID_COLOR);
}

/** Whether hexToRgba8 takes it: a saved text can hold any string. */
export const isHexColor = (text: string): boolean => /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text);

/** hex_to_rgba8: "#RRGGBB" or "#RRGGBBAA"; the first character is not looked at. */
export function hexToRgba8(hex: string): Rgba8 {
  return { r: channel(hex, 1), g: channel(hex, 3), b: channel(hex, 5), a: hex.length > 7 ? channel(hex, 7) : 0xff };
}

/** rgba8_to_hex: always eight upper-case digits. */
export function rgba8ToHex(color: Rgba8): string {
  const text = [color.r, color.g, color.b, color.a].map((value) => value.toString(16).toUpperCase().padStart(2, "0"));
  return `#${text.join("")}`;
}
