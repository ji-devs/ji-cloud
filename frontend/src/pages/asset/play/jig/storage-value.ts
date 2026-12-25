// Reads a value from the browser's storage or the address that anyone may have changed.
//
// Consumers: jig/restrictions, jig/state. Cases: restrictions.test.ts, state.test.ts.
import { StorageValueError } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";

/** Runs the decoder; a value it refuses becomes the fallback. */
export function readOr<T>(decode: () => T, fallback: T): T {
  try {
    return decode();
  } catch (error) {
    rethrowIfCrash(error);
    if (!(error instanceof StorageValueError)) throw error;
    return fallback;
  }
}
