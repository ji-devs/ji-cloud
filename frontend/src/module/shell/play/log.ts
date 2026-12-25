// The players' log lines, in the builds that have a logger.
//
// Owns: log::info! and log::warn! of the play shell (utils/src/logging.rs: only the local and sandbox builds log).
// Consumers: module/shell/play, module/kinds/*/play. Cases: entry/entry.test.tsx.
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";

export function logInfo(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.info(message);
}

export function logWarn(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.warn(message);
}
