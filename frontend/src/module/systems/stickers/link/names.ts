// How the editor names an activity of the JIG: by its number in the sidebar and its kind.
// Consumers: ./link-badge.tsx, ./link-picker.tsx. Cases: links.test.tsx.
import type { LiteModule } from "../../../../contract/index";
import { MODULE_KIND_STR } from "../../../../lib/module-kind";
import { STR_MODULE_DISPLAY_NAME } from "../../../../ui/module-kind/module-kind";

export const STR_FINISH = "Finish the JIG";

const NAMES: ReadonlyMap<string, string> = new Map(Object.entries(STR_MODULE_DISPLAY_NAME));
const STR_ACTIVITY = "Activity";

export function activityName(module: LiteModule, index: number): string {
  return `${index + 1}. ${NAMES.get(MODULE_KIND_STR[module.kind]) ?? STR_ACTIVITY}`;
}
