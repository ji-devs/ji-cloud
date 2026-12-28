// What the AI Creator says at each step, and the widget that answers it (frontend/apps/crates/entry/asset/edit/src/
// ai_creator/actions.rs:41-83,307-396 and dom.rs:89-99). The AI's own words replace a step's first line (turns.ts).
//
// Consumers: turns.ts, chat-view.tsx. Cases: chat.test.ts.
import type { ChatResponse, ChatStep, SourceKind, SuggestionsResponse } from "../../../../contract/index";
import { defaultActivities } from "./brief";
import type { Widget } from "./state";

export interface Line {
  readonly text: string;
  readonly widget?: Widget;
}

export const STR_TOPIC = "Sure. What should the JIG be about?";
export const STR_RATE_LIMITED = "That's a lot of requests in a short time. Please try again in a little while.";
export const STR_JIG_LIMIT = "Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs.";
const STR_TYPE = "What kind of JIG do you want to create?";
const STR_PARSHA = "Great choice. Want to make one on this week's parsha, or something else?";
const STR_AGE = "Which age group is it for?";
const STR_SOURCES =
  "Great. Did you teach a lesson on it? Add it and I'll write the questions from it. No material? I'll write everything myself.";
const STR_COUNT = "How many questions should the bank have?";
const STR_PLAN = "Here's the plan.";
const STR_PLAN_WORDS = "Here's the plan. Word puzzle answers must be one word, so I'll keep those answers short.";
const STR_READY = "Ready to build?";

const STR_PDF = "PDF";
const STR_TEXT = "Text";
const STR_WEB_PAGE = "Web page";

const STR_SUBTITLE_TYPE = "Start here: pick the kind of JIG";
const STR_SUBTITLE_START = "Assess & Review · suggestions for this week";
const STR_SUBTITLE_SOURCES = "Assess & Review · optional: add your material";
const STR_SUBTITLE_READY = "Assess & Review · ready to write";
const STR_SUBTITLE_ONE_LEFT = "Assess & Review · 1 thing left";

/** How many questions the AI proposes when the answer does not say. */
const DEFAULT_RECOMMENDED = 5;

export function greeting(givenName: string): string {
  return givenName === "" ? `Hi! ${STR_TYPE}` : `Hi ${givenName}! ${STR_TYPE}`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function sourceKindText(kind: SourceKind): string {
  return { Pdf: STR_PDF, Text: STR_TEXT, Link: STR_WEB_PAGE }[kind];
}

/** today_label: "FRIDAY 27 NOVEMBER", in the browser's time zone. */
export function todayLabel(now: Date): string {
  const name = (options: Intl.DateTimeFormatOptions): string => now.toLocaleDateString("en-US", options).toUpperCase();
  return `${name({ weekday: "long" })} ${now.getDate()} ${name({ month: "long" })}`;
}

export function subtitle(step: ChatStep, missing: number): string {
  switch (step) {
    case "Type":
      return STR_SUBTITLE_TYPE;
    case "Start":
      return STR_SUBTITLE_START;
    case "Sources":
      return STR_SUBTITLE_SOURCES;
    case "Ready":
      return STR_SUBTITLE_READY;
    default:
      return missing === 1 ? STR_SUBTITLE_ONE_LEFT : `Assess & Review · ${missing} things left`;
  }
}

function topicLine(suggestions: SuggestionsResponse | null): Line {
  const holiday = suggestions?.holiday ?? null;
  const hasParsha = (suggestions?.parsha ?? null) !== null;
  if (holiday !== null) {
    const days = holiday.days_until;
    const when = days === 7 ? "in a week" : days === 0 ? "today" : `in ${plural(days, "day", "days")}`;
    return {
      text: `Great choice. **${holiday.name} starts ${when}** — want to make one for it?${hasParsha ? " Or on this week's parsha?" : ""} I'll turn it into one JIG with several activities.`,
      widget: { kind: "Suggestions" },
    };
  }
  return hasParsha ? { text: STR_PARSHA, widget: { kind: "Suggestions" } } : { text: STR_TOPIC };
}

function countLine({ source_ids, sources }: ChatResponse["brief"]): string {
  if (source_ids.length === 0) return STR_COUNT;
  const pages = sources.reduce((sum, source) => sum + (source.pages ?? 0), 0);
  const lesson = pages > 0 ? `your ${pages}-page lesson` : "your lesson";
  return `Got it — I read ${lesson}. I'll only ask about what's in it, so the review matches what your class learned. ${STR_COUNT}`;
}

const NUMBERS = ["none", "one", "two", "three", "four"] as const;

function activitiesLine(count: number, isFirstChoice: boolean): string {
  if (!isFirstChoice) return "Which activities should the questions go into? Your last choice is still ticked — tap to change.";
  const picked = NUMBERS[defaultActivities().length] ?? "some";
  return `${count} it is. Which activities should the questions go into? Every question has one answer, so it can work in any of these. I've picked ${picked} to start — tap to change.`;
}

/** step_lines. `isFirstChoice`: the ticked activities are the ones that the page starts with. */
export function stepLines({ step, brief, recommended_count, theme_preview }: ChatResponse, suggestions: SuggestionsResponse | null, isFirstChoice = true): readonly Line[] {
  const count = brief.question_count ?? 0;
  switch (step) {
    case "Type":
      return [{ text: STR_TYPE, widget: { kind: "TypeCards" } }];
    case "Start":
      return [brief.topic === null ? topicLine(suggestions) : { text: STR_AGE, widget: { kind: "AgeChips" } }];
    case "Sources":
      return [{ text: STR_SOURCES, widget: { kind: "Upload" } }];
    case "Count":
      return [{ text: countLine(brief), widget: { kind: "CountChips" } }];
    case "Activities":
      return [{ text: activitiesLine(count, isFirstChoice), widget: { kind: "Activities" } }];
    case "Ready":
      return [
        { text: brief.activities.includes("WordPuzzles") ? STR_PLAN_WORDS : STR_PLAN, widget: { kind: "Plan", brief, theme: theme_preview } },
        { text: STR_READY, widget: { kind: "ReadyChips" } },
      ];
    case "ShortLesson": {
      const recommended = recommended_count ?? DEFAULT_RECOMMENDED;
      return [
        {
          text: `Your lesson covers enough for about **${recommended}** good questions. If I write ${count}, some will repeat or go beyond what you taught. How many should I make?`,
          widget: { kind: "ShortLesson", recommended },
        },
      ];
    }
  }
}
