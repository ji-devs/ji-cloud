// The one-time "beta tooltip" flag of the header (components/src/page_header/state.rs:21-45).
import type { Result } from "../../contract/index";
import { rethrowIfCrash } from "../../lib/crash";

/** External contract: the localStorage key, shared with every earlier session of the site. */
const BETA_TOOLTIP_KEY = "beta-tooltip";

/**
 * True the first time it is called for a storage, which it then marks; false without a storage.
 * Legacy behavior: no header shows a tooltip for it, only the stored value remains (state.rs:21-53,
 * PB-Q-_shared-chrome-22).
 */
export function showBetaTooltipOnce(storage: Result<Storage, string>): boolean {
  if (!storage.ok) return false;
  if (storage.value.getItem(BETA_TOOLTIP_KEY) !== null) return false;
  try {
    storage.value.setItem(BETA_TOOLTIP_KEY, "hidden");
  } catch (error) {
    // A full or refused storage is ignored.
    rethrowIfCrash(error);
  }
  return true;
}
