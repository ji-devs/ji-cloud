// The picture of an activity (elements/src/entry/asset/ai-creator/widgets.ts:6-9). Consumers: type-cards.tsx,
// activities.tsx, plan.tsx. Cases: chat-view.test.tsx.
import type { ModuleKind } from "../../../../contract/index";
import { moduleKindAsStr } from "../../../../lib/module-kind";
import { mediaUi } from "../../../../lib/path";

/** Word Puzzles has no picture of its own. */
export function activityIcon(kind: ModuleKind): string {
  return mediaUi(`entry/jig/modules/small/${moduleKindAsStr(kind === "WordPuzzles" ? "FindAnswer" : kind)}.svg`);
}
