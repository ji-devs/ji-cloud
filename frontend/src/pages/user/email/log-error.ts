// The log line of the email pages (frontend/apps/crates/entry/user/src/email). Consumers: confirmation, verify.
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";

/** log::error!: only the local and sandbox builds have a logger. */
export function logError(): void {
  if (isDebugLog(REMOTE_TARGET)) console.error("Got error!");
}
