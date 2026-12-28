// The state of a Dig Site's play: its game, and what the JIG player hears of it.
//
// The points of the first round count. In a later round the student can only find as much again, so it adds none.
// Every change of a round is reported for the teacher's code report, from the start on, so that an unfinished dig shows as
// one. The JIG player keeps the best round.
// Consumers: ./index.ts, ./view/view.tsx. Cases: player.test.tsx.
import { unwrapJi } from "../../../../lib/crash";
import { postToJigPlayer } from "../../../../lib/iframe";
import { DIG_SITE_POINTS_EACH } from "../../../../lib/module-body/dig-site";
import { setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../shell/play/entry/state";
import type { RawData } from "../body";
import { createGame, setPaused, type Game, type Round } from "./game/state";

export interface Base extends PlayBase {
  readonly game: Game;
}

export function createBase({ moduleId, stableModuleId, playPhase, raw }: InitFromRawArgs<RawData>): Base {
  const report = ({ squares, finds }: Round): void => {
    postToJigPlayer({
      AddCodeSessionInfo: {
        DigSite: {
          stable_module_id: stableModuleId,
          finds: finds.map(({ artifact, uncovered, collected, heardToEnd }) => ({ artifact_id: artifact.id, name: artifact.name, uncovered, collected, heard_to_end: heardToEnd ?? undefined })),
          empty_squares: squares.filter(({ look }) => look.get().state === "empty").length,
        },
      },
    });
  };
  const game = createGame(unwrapJi(raw.content), {
    onRound: (round, isFirst) => {
      if (isFirst) postToJigPlayer({ SetMaxPoints: round.finds.length * DIG_SITE_POINTS_EACH });
      report(round);
    },
    onCollect: (points) => postToJigPlayer({ AddPoints: points }),
    onChange: report,
    onDone: () => setPlayPhase(playPhase, { Ending: "Next" }),
  });
  // The start screen has the instructions, so the JIG player does not show them before it.
  return { moduleId, stableModuleId, playPhase, game, handlePause: (isPaused) => setPaused(game, isPaused) };
}
