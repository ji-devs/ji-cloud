// The state of a wheel's play: its game, and what the JIG player hears of it.
//
// The points count as they are earned. Playing again adds only what is better than the best attempt before. Every finished
// attempt is reported for the teacher's code report, where the JIG player keeps the best one.
// Limitation: in the games whose most points differ between attempts (Picture balloons, Word builder with starter words,
// Say it fast above its full score), the JIG's percentage after Play again sets the best points against the highest most
// of any attempt, so it can be too low. The teacher's report takes both from one attempt.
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
  const onMaxPoints = (points: number): void => {
    if (points <= most) return;
    postToJigPlayer({ SetMaxPoints: points });
    most = points;
  };
  const onPoints = (points: number): void => {
    if (points <= best) return;
    postToJigPlayer({ AddPoints: points - best });
    best = points;
  };
  const onAttempt = (items: readonly JigPlaySessionWheelItem[]): void => {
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
    game: createGame({ isLive: () => !isBehindInstructions(base), random: pageRandom, onMaxPoints, onPoints, onAttempt, onDone }),
  };
  return base;
}
