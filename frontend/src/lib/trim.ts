// str::trim, trim_start and trim_end: Rust strips the characters with the White_Space property. That includes U+0085
// and excludes U+FEFF, the opposite of String.prototype.trim.
//
// Consumers: ui/lists, lib/assess-review, pages/{user,admin,classroom,kids,asset/edit}. Cases: trim.test.ts.

export function trimStart(text: string): string {
  return text.replace(/^\p{White_Space}+/u, "");
}

export function trimEnd(text: string): string {
  return text.replace(/\p{White_Space}+$/u, "");
}

export function trim(text: string): string {
  return trimEnd(trimStart(text));
}
