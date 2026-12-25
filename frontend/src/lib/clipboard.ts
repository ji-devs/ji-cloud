// The clipboard (frontend/apps/crates/utils/src/clipboard.rs).
//
// Owns: writeText. Consumers: share asset, student codes, circles. Cases: clipboard.test.ts.

/** write_text: nothing waits for the answer; a refused write stays an unhandled rejection. */
export function writeText(value: string): void {
  void navigator.clipboard.writeText(value);
}
