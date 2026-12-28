// A code as a number.
// Consumers: actions, scanner. Cases: scanner.test.tsx, ../router.test.tsx.

/** Undefined when it is no code. Leading zeros may be missing: the server gives codes out as numbers. */
export function parseCode(text: string): number | undefined {
  return /^[0-9]{1,6}$/.test(text) ? Number(text) : undefined;
}
