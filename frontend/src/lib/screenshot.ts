// Module screenshots (frontend/apps/crates/utils/src/screenshot.rs).
//
// Owns: asking the screenshot function for a new picture of a module, and whether this page is being photographed.
// External contract: the function's query parameters, and ?screenshot=true on the player URL it opens.
// Consumers: the module editor shell (after a save), the module thumbnail, admin curation, the AI Creator.
// Cases: screenshot.test.ts.
import type { AssetId, DraftOrLive, ModuleId, ModuleKind } from "../contract/index";
import { assetIdType, assetIdUuid } from "./asset-id";
import { rethrowIfCrash } from "./crash";
import { isDebugLog, REMOTE_TARGET, screenshotUrl } from "./env";
import { MODULE_KIND_STR } from "./module-kind";
import { isParamBool } from "./routes";
import { SETTINGS } from "./settings";

export const SCREENSHOT_PARAM = "screenshot";

/** is_screenshot_url: on the router URL. */
export function isScreenshotUrl(): boolean {
  return isParamBool(SCREENSHOT_PARAM);
}

/** log::error!: only the local and sandbox builds have a logger. */
function logError(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.error(message);
}

/** Whether serde would read a ScreenshotResponse (screenshot.rs:27-35); the values are not used. */
function isScreenshotResponse(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  return ["jpg", "taskName", "taskUrl"].every((key) => typeof Reflect.get(value, key) === "string");
}

/**
 * Asks for a screenshot, which comes later. A failure is logged and gives false. An aborted `signal` stands for the
 * dropped future: the request is cancelled and nothing is logged.
 */
export async function callScreenshotService(
  assetId: AssetId,
  moduleId: ModuleId,
  kind: ModuleKind,
  draftOrLive: DraftOrLive,
  signal?: AbortSignal,
): Promise<boolean> {
  const url =
    `${screenshotUrl(SETTINGS.remoteTarget)}?asset=${assetIdUuid(assetId)}&asset_type=${assetIdType(assetId)}` +
    `&module=${moduleId}&kind=${MODULE_KIND_STR[kind]}&draft_or_live=${draftOrLive}`;
  let response: Response;
  try {
    response = await fetch(url, signal === undefined ? {} : { signal });
  } catch (error) {
    rethrowIfCrash(error);
    if (signal?.aborted === true) return false;
    logError("Couldn't save screenshot!");
    return false;
  }
  // An error status is not looked at: its body is just not a screenshot answer (awsm_web fetch_url).
  try {
    const body: unknown = JSON.parse(await response.text());
    if (isScreenshotResponse(body)) return true;
  } catch (error) {
    rethrowIfCrash(error);
    if (signal?.aborted === true) return false;
  }
  logError("Couldn't deserialize screenshot response!");
  return false;
}
