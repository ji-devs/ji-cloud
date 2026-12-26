// Pictures of activities, which the screenshot service takes when it's asked (backend/screenshot).
import type { ModuleId, ModuleKind, JigId } from "../../../frontend/src/contract/index";
import { MODULE_KIND_STR } from "../../../frontend/src/lib/module-kind";
import { imageLib } from "../../../frontend/src/lib/path";
import { SCREENSHOT_URL } from "./config";
import { ToolError } from "./errors";

const REQUEST_MS = 10_000;
const LOOK_EVERY_MS = 2_500;
const LOOK_FOR_MS = 90_000;

interface Activity {
  readonly jigId: JigId;
  readonly id: ModuleId;
  readonly kind: ModuleKind;
}

export const thumbnailUrl = ({ jigId, id }: Pick<Activity, "jigId" | "id">): string => imageLib({ lib: "screenshot", size: "full", id: `${jigId}/${id}` });

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks for a new picture of the draft. It's there some seconds later. False if the service can't be reached. */
export async function requestScreenshot({ jigId, id, kind }: Activity): Promise<boolean> {
  const query = new URLSearchParams({ asset: jigId, asset_type: "jig", module: id, kind: MODULE_KIND_STR[kind], draft_or_live: "draft" });
  const response = await fetch(`${SCREENSHOT_URL}?${query}`, { signal: AbortSignal.timeout(REQUEST_MS) }).catch(() => undefined);
  await response?.body?.cancel();
  return response?.ok === true;
}

/** Past the caches in between. */
const fresh = (url: string): string => `${url}?t=${Date.now()}`;

/** Which version of the picture is there; "" for none. */
async function versionOf(url: string): Promise<string> {
  const response = await fetch(fresh(url), { method: "HEAD", signal: AbortSignal.timeout(REQUEST_MS) }).catch(() => undefined);
  if (response?.ok !== true) return "";
  return response.headers.get("x-goog-generation") ?? response.headers.get("last-modified") ?? response.headers.get("etag") ?? "";
}

/** A new picture of the draft. Base64 of a JPEG. */
export async function takeScreenshot(activity: Activity): Promise<string> {
  const url = thumbnailUrl(activity);
  const before = await versionOf(url);
  if (!(await requestScreenshot(activity))) throw new ToolError("Pictures of activities can't be taken right now. Use the preview link instead.");
  const until = Date.now() + LOOK_FOR_MS;
  while (Date.now() < until) {
    await wait(LOOK_EVERY_MS);
    const now = await versionOf(url);
    if (now === "" || now === before) continue;
    const response = await fetch(fresh(url), { signal: AbortSignal.timeout(REQUEST_MS) });
    if (response.ok) return Buffer.from(await response.arrayBuffer()).toString("base64");
  }
  throw new ToolError(`The picture isn't ready yet. It will be at ${url} in a while, or use the preview link.`);
}
