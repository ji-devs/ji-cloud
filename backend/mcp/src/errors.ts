// What goes wrong, and who hears of it.

/** Something that the AI app or the person can do something about. The message is for the AI app. */
export class ToolError extends Error {
  override readonly name = "ToolError";
}

/** Our own fault: for the log, as Google Cloud reads it. */
export function logError(where: string, error: unknown): void {
  console.error(JSON.stringify({ severity: "ERROR", message: `${where}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}` }));
}
