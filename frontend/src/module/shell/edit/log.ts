// The editor shell's log lines, in the builds that have a logger.
//
// Owns: log::info! and log::error! of the edit shell (utils/src/logging.rs: only the local and sandbox builds log).
// Consumers: module/shell/edit. Cases: entry.test.tsx.
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";

export function logInfo(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.info(message);
}

export function logError(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.error(message);
}
