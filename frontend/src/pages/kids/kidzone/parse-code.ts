// A code as a number.
// Consumers: actions, scanner. Cases: scanner.test.tsx, ../router.test.tsx.

const I32_MIN = -2147483648;
const I32_MAX = 2147483647;

/**
 * `str::parse::<i32>`: a sign and leading zeros are fine. Undefined when it is no number.
 * Legacy behavior: any i32 in the address is sent, whatever its length or sign
 * (frontend/apps/crates/entry/kids/src/kidzone/actions.rs:58-60, PB-Q-kids-08).
 */
export function parseCode(text: string): number | undefined {
  if (!/^[+-]?[0-9]+$/.test(text)) return undefined;
  const code = Number(text);
  return code >= I32_MIN && code <= I32_MAX ? code : undefined;
}
