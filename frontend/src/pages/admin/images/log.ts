// The log lines of the image pages, in the builds that have a logger: local and sandbox. Consumers: admin/images/meta.
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";

export function logWarn(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.warn(message);
}

export function logError(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.error(message);
}
