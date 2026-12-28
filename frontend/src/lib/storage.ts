// Browser storage keys and accessors (frontend/apps/crates/utils/src/storage.rs). The keys and value formats
// are external contracts: earlier sessions of the old and the new build read the same storage.
//
// Owns: the CSRF token in localStorage. Consumers: lib/api (every authenticated request), the login and
// logout flows. Cases: storage.test.ts; every authenticated request case.
import { expectOkJi, rethrowIfCrash, UNWRAP_JI_MESSAGE, unwrapJi } from "./crash";
import { isDebugLog, REMOTE_TARGET } from "./env";

/** External contract: the localStorage key of the CSRF token, written at login and read on every request. */
export const CSRF_STORAGE_NAME = "X-CSRF";

/** window.local_storage()? then ok_or_else: any failure to get the storage is an Err (storage.rs:32-37). */
export function getLocalStorage(): { ok: true; value: Storage } | { ok: false; error: string } {
  // window() is unwrap_ji'd: no window is a crash, not an Err.
  const win = unwrapJi(typeof window === "undefined" ? null : window);
  try {
    return { ok: true, value: win.localStorage };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error: error instanceof Error ? error.message : "could not get local storage!" };
  }
}

/** storage.rs:7-18: a missing token is logged (debug_log builds only have a logger) and read as None. */
export function loadCsrfToken(): string | undefined {
  const value = expectOkJi(getLocalStorage(), UNWRAP_JI_MESSAGE).getItem(CSRF_STORAGE_NAME);
  if (value === null) {
    if (isDebugLog(REMOTE_TARGET)) console.warn("unable to load CSRF!");
    return undefined;
  }
  return value;
}

export function saveCsrfToken(csrf: string): void {
  expectOkJi(getLocalStorage(), UNWRAP_JI_MESSAGE).setItem(CSRF_STORAGE_NAME, csrf);
}

export function deleteCsrfToken(): void {
  expectOkJi(getLocalStorage(), UNWRAP_JI_MESSAGE).removeItem(CSRF_STORAGE_NAME);
}
