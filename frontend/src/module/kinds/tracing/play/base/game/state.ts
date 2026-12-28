// One try at one item: what is drawn, where to start, and the score at its end.
//
// Owns: entry/module/tracing/play/src/base/game/state.rs. Consumers: ../state.ts, actions.ts, game.tsx.
// Cases: ../base.test.tsx.
import type { TraceItem } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { moduleImageUrl } from "../../../../../../lib/path";
import type { BoardInk } from "../../../common/board";
import { createTry, type TryScore, type TryState } from "../../../common/scoring";
import { STR_START_HERE } from "../../strings";
import { hasTriesLeft, itemReport, type Base } from "../state";

export type Phase = { readonly kind: "Tracing" | "WellDone" } | { readonly kind: "ScoreCard"; readonly info: ScoreInfo };

export interface ScoreInfo {
  readonly score: TryScore;
  readonly stars: number;
  readonly passed: boolean;
  /** This try is the best so far. */
  readonly savedBest: boolean;
  readonly best: number;
  /** This try unlocked the other cursors. */
  readonly unlockedNow: boolean;
  readonly triesLeft: boolean;
  readonly isLast: boolean;
  /** The trace, in its real colors. */
  readonly ink: readonly BoardInk[];
}

type Timer = ReturnType<typeof setTimeout>;

export interface Game {
  readonly base: Base;
  readonly index: number;
  readonly item: TraceItem;
  readonly strokes: readonly string[];
  readonly guideImage: string | undefined;
  readonly guideOutline: string | undefined;
  /** Changed in place; `refresh` of actions.ts shows it. */
  readonly tryState: TryState;
  readonly ink: Mutable<readonly BoardInk[]>;
  readonly fading: Mutable<readonly BoardInk[]>;
  readonly phase: Mutable<Phase>;
  /** The stroke to draw next. */
  readonly currentStroke: Mutable<number | null>;
  /** For each stroke whether it is complete. */
  readonly done: Mutable<readonly boolean[]>;
  /** "Start here" or "Start at number 2". */
  readonly startLabel: Mutable<string | null>;
  /** The ring and the parked cursor at the current stroke's start. */
  readonly showRing: Mutable<boolean>;
  /** The ring is there because a stroke was rejected. */
  rejectedHint: boolean;
  readonly oops: Mutable<boolean>;
  oopsTimer: Timer | null;
  /** Shows where to start after a rejected stroke has faded. */
  rejectTimer: Timer | null;
  /** Moves on after "Well done!". */
  wellDoneTimer: Timer | null;
  audioPlayed: boolean;
  /** The best score before this try. */
  readonly bestBefore: number | null;
  /** No tries are left: the item shows, but cannot be traced. */
  readonly locked: boolean;
}

export function createGame(base: Base, index: number, item: TraceItem): Game {
  const { strictness, out_of_order: outOfOrder, show_start } = base.settings;
  const { guide } = item;
  const strokes = item.strokes.map(({ path }) => path);
  const locked = !hasTriesLeft(base, index);
  const showStart = show_start && !locked;
  return {
    base,
    index,
    item,
    strokes,
    guideImage: guide !== null && "Image" in guide ? moduleImageUrl(guide.Image.lib, guide.Image.kind, "Resized", guide.Image.id) : undefined,
    guideOutline: guide !== null && "Outline" in guide ? guide.Outline : undefined,
    tryState: createTry(item, strictness, outOfOrder),
    ink: createMutable<readonly BoardInk[]>([]),
    fading: createMutable<readonly BoardInk[]>([]),
    phase: createMutable<Phase>({ kind: "Tracing" }),
    currentStroke: createMutable<number | null>(0),
    done: createMutable<readonly boolean[]>(strokes.map(() => false)),
    startLabel: createMutable(showStart ? STR_START_HERE : null),
    showRing: createMutable(showStart),
    rejectedHint: false,
    oops: createMutable(false),
    oopsTimer: null,
    rejectTimer: null,
    wellDoneTimer: null,
    audioPlayed: false,
    bestBefore: itemReport(base, index).best,
    locked,
  };
}
