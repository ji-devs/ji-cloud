// The brief of an Assess & Review JIG that the AI Creator collects: empty at first, what is still missing in it, and the
// activities it can have (shared/rust/src/domain/jig/assess_review.rs:240-376 and
// frontend/apps/crates/entry/asset/edit/src/ai_creator/mod.rs:210-243).
//
// Consumers: every file of this directory. Cases: chat.test.ts, brief-panel.test.tsx.
import type { AgeRangeId, AssessReviewBrief, BriefField, ModuleKind } from "../../../../contract/index";
import { ACTIVITY_KINDS } from "../../../../lib/assess-review";
import { SETTINGS } from "../../../../lib/settings";

export const JIG_TYPE_ASSESS_REVIEW = "assess_review";
export const MIN_QUESTION_COUNT = 5;
export const MAX_QUESTION_COUNT = 50;

/** AssessReviewBrief::default. The order of the fields is the order they are sent in. */
export const EMPTY_BRIEF: AssessReviewBrief = {
  jig_type: null,
  topic: null,
  age_ranges: [],
  sources: [],
  source_ids: [],
  question_count: null,
  activities: [],
  difficulty: null,
  language: "en",
  age_band: null,
  sources_done: false,
  source_capacity: null,
  allow_general_knowledge: false,
  theme: null,
};

/** AssessReviewBrief::missing: the required fields without a value, in order. */
export function missingFields(brief: AssessReviewBrief): BriefField[] {
  const absent: readonly (readonly [BriefField, boolean])[] = [
    ["jig_type", brief.jig_type === null],
    ["topic", topicText(brief) === ""],
    ["age_group", brief.age_ranges.length === 0],
    ["number_of_questions", brief.question_count === null],
    ["activities", brief.activities.length === 0],
  ];
  return absent.filter(([, isAbsent]) => isAbsent).map(([field]) => field);
}

export function topicText(brief: AssessReviewBrief): string {
  return (brief.topic ?? "").trim();
}

/** An age group: its id and its name. */
export interface Age {
  readonly id: AgeRangeId;
  readonly name: string;
}

/** The names of the brief's age groups; one that is not in the list is left out. */
export function ageNames(brief: AssessReviewBrief, ages: readonly Age[]): string {
  return brief.age_ranges.flatMap((id) => ages.find((age) => age.id === id)?.name ?? []).join(", ");
}

/** offered_activities: Word Puzzles only where it is released. */
export function offeredActivities(): readonly ModuleKind[] {
  return ACTIVITY_KINDS.filter((kind) => kind !== "WordPuzzles" || SETTINGS.remoteTarget !== "release");
}

/** Those of `kinds` that have a tile. */
export function onlyOffered(kinds: readonly ModuleKind[]): readonly ModuleKind[] {
  return kinds.filter((kind) => offeredActivities().includes(kind));
}

/** default_activities: the ones ticked at first. */
export function defaultActivities(): readonly ModuleKind[] {
  return offeredActivities().filter((kind) => kind !== "Flashcards");
}

/** `str::parse::<u8>()` */
export function parseU8(text: string): number | undefined {
  if (!/^\+?[0-9]+$/.test(text)) return undefined;
  const value = Number(text);
  return value <= 255 ? value : undefined;
}

export function clampCount(count: number): number {
  return Math.min(MAX_QUESTION_COUNT, Math.max(MIN_QUESTION_COUNT, count));
}
