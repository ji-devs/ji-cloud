// Reads a value a contract decoder may refuse and crashes the way the player's reader does.
//
// Consumers: jig/restrictions, jig/state. Cases: restrictions.test.ts, state.test.ts.
import { StorageValueError } from "../../../../contract/index";
import { rethrowIfCrash, unwrapOk, unwrapOkJi } from "../../../../lib/crash";

/** Runs the decoder; its StorageValueError becomes the crash it names. */
export function orCrash<T>(decode: () => T): T {
  try {
    return decode();
  } catch (error) {
    rethrowIfCrash(error);
    if (!(error instanceof StorageValueError)) throw error;
    const refused = { ok: false as const, error: error.message };
    return error.crash === "unwrap_ji" ? unwrapOkJi<T, string>(refused) : unwrapOk<T, string>(refused);
  }
}
