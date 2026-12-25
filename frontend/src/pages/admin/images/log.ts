// The log lines of the image, category and locale pages, in the builds that have a logger.
//
// Owns: their log::info!, log::warn! and log::error! (utils/src/logging.rs: only the local and sandbox builds log).
// Consumers: admin/images, admin/image-table, admin/categories, admin/locale.
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";

export function logInfo(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.info(message);
}

export function logWarn(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.warn(message);
}

export function logError(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.error(message);
}
