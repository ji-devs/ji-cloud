// The clipboard (frontend/apps/crates/utils/src/clipboard.rs).
//
// Owns: writeText. Consumers: share asset, student codes, circles, KidZones. Cases: clipboard.test.ts.
import { rethrowIfCrash } from "./crash";

/** Whether the browser let the text be copied. */
export async function writeText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
}
