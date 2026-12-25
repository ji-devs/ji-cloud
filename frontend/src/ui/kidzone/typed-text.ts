// The text of a box, as it is kept and saved.
//
// Consumers: pages/kids and pages/classroom/kidzones, every box that is saved or that the Hebrew keyboard types into.
// Cases: typed-text.test.ts, pages/kids/studio/studio.test.tsx.

/**
 * What a box holds, with half an emoji as U+FFFD: the delete key takes one code unit, and the server refuses a JIG with
 * half a pair in it. The box itself stays as it is.
 *
 * External contract: a Rust String cannot hold half a pair, so the saved text has always had U+FFFD there
 * (frontend/elements/src/core/hebrew-buttons/hebrew-keyboard/hebrew-keyboard.ts:241, where the key takes one unit).
 */
export function typedText(field: { readonly value: string } | undefined): string {
  return (field?.value ?? "").replace(/\p{Surrogate}/gu, "\ufffd");
}
