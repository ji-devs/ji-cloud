// The Display of a Rust f32.
//
// Owns: f32Text. Consumers: lib/jig-codes (points), ui/kidzone/cards (font sizes), pages/admin/users (the amount due).
// Cases: f32-text.test.ts.
import { rustNumberDisplay } from "../contract/index";

/** An f32 as Rust prints it: the shortest text that reads back as the same f32. */
export function f32Text(value: number): string {
  if (Object.is(value, -0)) return rustNumberDisplay(value);
  for (let digits = 1; digits < 9; digits += 1) {
    const short = Number(value.toPrecision(digits));
    if (Math.fround(short) === value) return rustNumberDisplay(short);
  }
  return rustNumberDisplay(Number(value.toPrecision(9)));
}
