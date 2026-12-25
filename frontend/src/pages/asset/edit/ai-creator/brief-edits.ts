// An edit in the brief panel (edit_brief, frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:754-809).
//
// Consumer: chat-view.tsx. Cases: chat.test.ts.
import type { AssessReviewBrief, Difficulty } from "../../../../contract/index";
import { uuidTryParse } from "../../../../lib/routes";
import { clampCount, offeredActivities, parseU8 } from "./brief";
import { updateBrief, type AiCreatorState, type RowField } from "./state";
import { send } from "./turns";

export const DIFFICULTIES: readonly Difficulty[] = ["Easy", "Medium", "Hard"];

/** The change that these values are; undefined when they cannot be one. The values of a single choice are one. */
function changeOf(field: RowField, values: readonly string[]): Partial<AssessReviewBrief> | undefined {
  const text = (values[0] ?? "").trim();
  switch (field) {
    case "topic":
      return text === "" ? undefined : { topic: text };
    case "age_group": {
      const ids = values.flatMap((value) => uuidTryParse(value) ?? []);
      return ids.length === 0 ? undefined : { age_ranges: ids };
    }
    case "number_of_questions": {
      const count = parseU8(text);
      return count === undefined ? undefined : { question_count: clampCount(count) };
    }
    case "activities": {
      const kinds = values.flatMap((value) => offeredActivities().find((kind) => kind === value) ?? []);
      return kinds.length === 0 ? undefined : { activities: kinds };
    }
    case "difficulty":
      return { difficulty: DIFFICULTIES.find((difficulty) => difficulty === text) ?? null };
    case "language":
      return text === "en" || text === "he" ? { language: text } : undefined;
    default:
      return undefined;
  }
}

/** The edit goes out with a turn, so that the chat moves on when it answered the step. */
// Legacy behavior: an editor that was open before a turn can be saved during it, and that turn's answer then puts the old
// value back (ai_creator/actions.rs:196-200,805-808, PB-Q-ai-creator-10).
export function editBrief(state: AiCreatorState, field: RowField, values: readonly string[]): void {
  const change = changeOf(field, values);
  if (change === undefined) return;
  if (change.activities !== undefined) state.tiles.set(change.activities);
  updateBrief(state, field, "chosen", change);
  send(state, "", { typed: false, show: false });
}
