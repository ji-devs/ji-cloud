// Links from a text or a picture to another activity of the JIG. An app names it by its id. Activities save the stable id,
// which stays the same when the JIG is published or copied.
import type { ModuleId, StableModuleId, StickerLink } from "../../../../frontend/src/contract/index";
import { ToolError } from "../errors";

/** The JIG around an activity. */
export interface JigAround {
  /** The activity itself; undefined for a new one. */
  readonly self?: ModuleId | undefined;
  /** An API from before links doesn't send the stable ids. */
  readonly modules: readonly { readonly id: ModuleId; readonly stableId?: StableModuleId | undefined }[];
}

const FINISH = "finish";
/** What a link says whose activity was removed. */
const GONE = "removed activity";

export function writeLink(to: string, { self, modules }: JigAround): StickerLink {
  if (to === FINISH) return "Finish";
  const found = modules.find(({ id }) => id === to);
  if (found === undefined) throw new ToolError(`There is no activity "${to}" in this JIG to go to. get_jig gives the \`activityId\` of each. "${FINISH}" goes to the end.`);
  if (found.id === self) throw new ToolError("A page can't link to itself.");
  if (found.stableId === undefined) throw new ToolError("Links can't be made right now. Try again in a few minutes.");
  return { Module: found.stableId };
}

export function readLink(link: StickerLink, { modules }: JigAround): string {
  if (link === "Finish") return FINISH;
  return modules.find(({ stableId }) => stableId === link.Module)?.id ?? GONE;
}
