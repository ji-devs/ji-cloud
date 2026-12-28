// Every type of activity, by the name that apps use.
import { bodyToBodyByKind, type Body, type ModuleKind } from "../../../../frontend/src/contract/index";
import { ToolError } from "../errors";
import { answerThis, listenAndLearn } from "./areas";
import { flashcards, matching, memory, quizGame } from "./cards";
import { customActivity } from "./custom";
import { dragAndDrop } from "./drag-drop";
import { embed, video } from "./embeds";
import type { ActivityType } from "./kind";
import { cover, poster } from "./poster";
import { tracing } from "./tracing";
import { alefBetWheel, shoreshWheel } from "./wheels";
import { wordPuzzle } from "./word-puzzles";

export const ACTIVITY_TYPES = {
  cover,
  poster,
  video,
  embed,
  "listen-and-learn": listenAndLearn,
  "answer-this": answerThis,
  "drag-and-drop": dragAndDrop,
  tracing,
  "word-puzzle": wordPuzzle,
  memory,
  matching,
  flashcards,
  "quiz-game": quizGame,
  "alef-bet-wheel": alefBetWheel,
  "shoresh-wheel": shoreshWheel,
  "custom-activity": customActivity,
} as const satisfies Record<string, ActivityType>;

export type ActivityTypeName = keyof typeof ACTIVITY_TYPES;
export const ACTIVITY_TYPE_NAMES = Object.keys(ACTIVITY_TYPES) as ActivityTypeName[];

/** Undefined for the kinds that nobody can add any more, and for a Dig Site and a Say It, which the tools can't make yet. */
export const typeOfKind = (kind: ModuleKind): ActivityTypeName | undefined => ACTIVITY_TYPE_NAMES.find((name) => ACTIVITY_TYPES[name].kind === kind);

/** The type of a saved activity, for reading or changing it. */
export function activityTypeOf(body: Body): ActivityType {
  const name = typeOfKind(bodyToBodyByKind(body).kind);
  if (name === undefined) throw new ToolError("This kind of activity can't be read or changed here. It can be moved or removed.");
  return ACTIVITY_TYPES[name];
}
