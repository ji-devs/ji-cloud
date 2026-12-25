// What the brief panel shows of the brief (frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:441-673).
// Consumers: brief-panel.tsx, brief-row.tsx, row-editor.tsx. Cases: brief-panel.test.tsx.
import type { AssessReviewBrief, BriefField } from "../../../../contract/index";
import { activityLabel } from "../edit/assess-review/requests";
import { ageNames, offeredActivities, topicText, type Age } from "./brief";
import { DIFFICULTIES } from "./brief-edits";
import { plural } from "./lines";
import type { AiCreatorState, RowField, Tag } from "./state";

export interface Option {
  readonly value: string;
  readonly label: string;
}

export interface BriefRow {
  readonly field: RowField;
  readonly label: string;
  readonly required: boolean;
  /** Empty when there is none. */
  readonly value: string;
  readonly tag: Tag | undefined;
  readonly editor: "none" | "text" | "number" | "checkboxes" | "select";
  readonly options: readonly Option[];
  readonly selected: readonly string[];
}

const STR_ASSESS_REVIEW = "Assess & Review";
const STR_NO_SOURCES = "None — written by AI";
const STR_HEADING = "Your brief";
const STR_HEADING_ASSESS_REVIEW = "Assess & Review brief";
const STR_NOTE = "The rest of the brief depends on the kind of JIG. Pick one to see what's needed.";
const STR_COMPLETE = "Everything needed is here";
const STR_EXPIRED = "Your file has expired. Add it again, or let me write it all for you.";
const STR_WAITING_FOR_FILE = "Waiting for your file";
const STR_PICK_TYPE = "Pick a JIG type to start";

const LANGUAGES: readonly Option[] = [
  { value: "en", label: "English" },
  { value: "he", label: "Hebrew" },
];

/** BriefField::label (shared/rust/src/domain/jig/assess_review.rs:358-367). */
const FIELD_LABELS: Readonly<Record<BriefField, string>> = {
  jig_type: "JIG type",
  topic: "topic",
  age_group: "age group",
  number_of_questions: "number of questions",
  activities: "activities",
};

/** A row that the panel cannot edit, or one with a single text; the others add their options. */
const PLAIN = { options: [], selected: [] } as const;

function sourcesValue(brief: AssessReviewBrief): string {
  if (brief.sources.length > 0) return brief.sources.map(({ name }) => name).join(", ");
  return brief.sources_done ? STR_NO_SOURCES : "";
}

/** rows: until there is a type, only that and what the AI has already read from what was typed. */
export function briefRows(brief: AssessReviewBrief, tags: Readonly<Partial<Record<RowField, Tag>>>, ages: readonly Age[]): readonly BriefRow[] {
  const type: BriefRow = {
    field: "jig_type",
    label: "JIG type",
    required: true,
    value: brief.jig_type === null ? "" : STR_ASSESS_REVIEW,
    tag: tags.jig_type,
    editor: "none",
    ...PLAIN,
  };
  const { difficulty, question_count } = brief;
  const rest: readonly BriefRow[] = [
    { field: "topic", label: "Topic", required: true, value: topicText(brief), tag: tags.topic, editor: "text", ...PLAIN },
    {
      field: "age_group",
      label: "Age group",
      required: true,
      value: ageNames(brief, ages),
      tag: tags.age_group,
      editor: "checkboxes",
      options: ages.map(({ id, name }) => ({ value: id, label: name })),
      selected: brief.age_ranges,
    },
    { field: "sources", label: "Source material", required: false, value: sourcesValue(brief), tag: tags.sources, editor: "none", ...PLAIN },
    {
      field: "number_of_questions",
      label: "Number of questions",
      required: true,
      value: question_count === null ? "" : String(question_count),
      tag: tags.number_of_questions,
      editor: "number",
      ...PLAIN,
    },
    {
      field: "activities",
      label: "Activities",
      required: true,
      value: brief.activities.map(activityLabel).join(", "),
      tag: tags.activities,
      editor: "checkboxes",
      options: offeredActivities().map((kind) => ({ value: kind, label: activityLabel(kind) })),
      selected: brief.activities,
    },
    {
      field: "difficulty",
      label: "Difficulty",
      required: false,
      value: difficulty ?? "",
      tag: tags.difficulty,
      editor: "select",
      options: DIFFICULTIES.map((value) => ({ value, label: value })),
      selected: difficulty === null ? [] : [difficulty],
    },
    {
      field: "language",
      label: "Language",
      required: false,
      value: brief.language === "he" ? "Hebrew" : "English",
      tag: tags.language ?? "default",
      editor: "select",
      options: LANGUAGES,
      selected: [brief.language],
    },
  ];
  return [type, ...(brief.jig_type === null ? rest.filter(({ value, tag }) => value !== "" && tag === "from chat") : rest)];
}

export interface BriefView {
  readonly heading: string;
  /** Empty when there is none. */
  readonly note: string;
  readonly banner: { readonly isComplete: boolean; readonly text: string } | undefined;
  readonly buttonLabel: string;
  readonly isReady: boolean;
}

/** The parts of the panel around the rows. Tracked reads. */
export function briefView(state: AiCreatorState): BriefView {
  const brief = state.brief.signal();
  const missing = state.missing.signal();
  const isExpired = state.sourcesExpired.signal();
  const isReady = missing.length === 0 && !isExpired;
  if (brief.jig_type === null) return { heading: STR_HEADING, note: STR_NOTE, banner: undefined, buttonLabel: STR_PICK_TYPE, isReady };
  if (isExpired && missing.length === 0) {
    return { heading: STR_HEADING_ASSESS_REVIEW, note: "", banner: { isComplete: false, text: STR_EXPIRED }, buttonLabel: STR_WAITING_FOR_FILE, isReady };
  }
  const text = isReady ? STR_COMPLETE : `Still missing: ${missing.map((field) => FIELD_LABELS[field]).join(", ")}`;
  const buttonLabel = isReady
    ? `Write ${plural(brief.question_count ?? 0, "question", "questions")}`
    : `${missing.length} more to answer`;
  return { heading: STR_HEADING_ASSESS_REVIEW, note: "", banner: { isComplete: isReady, text }, buttonLabel, isReady };
}
