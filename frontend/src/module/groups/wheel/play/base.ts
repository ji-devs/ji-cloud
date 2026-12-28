// The state of a wheel's play: its game, and what the JIG player hears of it.
//
// The points of the first attempt count as they are earned. The most points can differ between attempts (Picture balloons,
// Word builder with starter words, Say it fast above its full score), so a later attempt counts once it is finished, and
// only when a larger part of its points was earned than in the best one before. Every finished attempt is reported for the
// teacher's code report, where the JIG player keeps the best one.
// Limitation: a student who leaves the activity and opens it again starts a new play, and the JIG player sets the best
// points of all its plays against the highest most of any of them.
// Consumers: the wheel kinds' play/base/state.ts. Cases: module/kinds/alef-bet-wheel/play/index.test.ts.
import type { JigPlaySessionWheelItem, ModuleAssist, ModuleAssistUi } from "../../../../contract/index";
import { postToJigPlayer } from "../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../lib/random";
import { isBehindInstructions, setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../shell/play/entry/state";

/** What a game says of its score. */
export interface ScoreEnv {
  /** The most points that the running attempt can give, once that is known and each time it changes. */
  readonly onMaxPoints: (points: number) => void;
  /** The points of the running attempt, each time they change. */
  readonly onPoints: (points: number) => void;
  /** An attempt is finished: what was asked in it, and how that went. */
  readonly onAttempt: (items: readonly JigPlaySessionWheelItem[]) => void;
}

/** For the editor's canvas, where nobody keeps the score. */
export const NO_SCORE: ScoreEnv = { onMaxPoints: () => undefined, onPoints: () => undefined, onAttempt: () => undefined };

/** What every game gets, in the player and on the editor's canvas. */
export interface PlayEnv extends ScoreEnv {
  /** Whether the student can play now. */
  readonly isLive: () => boolean;
  readonly random: Random;
  /** Leaves the game after its end; undefined where there is nothing to go on to. */
  readonly onDone: (() => void) | undefined;
}

export interface WheelPlay<Game> extends PlayBase {
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly game: Game;
}

type Assists = { readonly instructions: ModuleAssist; readonly feedback: ModuleAssist };

export function createWheelPlay<RawData, Game>(args: InitFromRawArgs<RawData>, { instructions, feedback }: Assists, createGame: (env: PlayEnv) => Game): WheelPlay<Game> {
  const { playPhase } = args;
  let [best, most] = [0, 0];
  /** The largest part of its points that a finished attempt earned; `best` is rounded to whole points. */
  let bestPart = 0;
  let [isFirstAttempt, isPaused] = [true, false];
  const raiseMost = (points: number): void => {
    if (points <= most) return;
    postToJigPlayer({ SetMaxPoints: points });
    most = points;
  };
  const raiseBest = (points: number): void => {
    if (points <= best) return;
    postToJigPlayer({ AddPoints: points - best });
    best = points;
  };
  const countLaterAttempt = (items: readonly JigPlaySessionWheelItem[]): void => {
    const points = items.reduce((sum, item) => sum + item.points, 0);
    const mostNow = items.reduce((sum, item) => sum + item.max_points, 0);
    const part = mostNow === 0 ? 0 : points / mostNow;
    if (part <= bestPart) return;
    bestPart = part;
    raiseMost(mostNow);
    raiseBest(Math.round(part * most));
  };
  const onAttempt = (items: readonly JigPlaySessionWheelItem[]): void => {
    if (!isFirstAttempt) countLaterAttempt(items);
    else if (most > 0) {
      // An attempt in which nothing could be earned leaves the next one to be the first.
      isFirstAttempt = false;
      bestPart = best / most;
    }
    if (items.length > 0) postToJigPlayer({ AddCodeSessionInfo: { Wheel: { stable_module_id: args.stableModuleId, items: [...items] } } });
  };
  const goOn = (): void => setPlayPhase(playPhase, { Ending: "Next" });
  const onDone = (): void => {
    if (moduleAssistHasContent(feedback)) base.feedback.set(feedback);
    else goOn();
  };
  const base: WheelPlay<Game> = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    playPhase,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    getModuleAssist: () => instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") goOn();
    },
    handlePause: (value) => {
      isPaused = value;
    },
    game: createGame({
      isLive: () => !isPaused && !isBehindInstructions(base),
      random: pageRandom,
      onMaxPoints: (points) => {
        if (isFirstAttempt) raiseMost(points);
      },
      onPoints: (points) => {
        if (isFirstAttempt) raiseBest(points);
      },
      onAttempt,
      onDone,
    }),
  };
  return base;
}
