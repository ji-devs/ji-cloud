// The JIG player's log lines, in the builds that have a logger.
//
// Owns: log::info! and log::warn! of the player (frontend/apps/crates/utils/src/logging.rs: only the local and sandbox
// builds log). Consumers: jig/actions, jig/restrictions, jig/assess-review. Cases: loading.test.ts, restrictions.test.ts.
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";

export function logInfo(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.info(message);
}

export function logWarn(...message: readonly unknown[]): void {
  if (isDebugLog(REMOTE_TARGET)) console.warn(...message);
}
