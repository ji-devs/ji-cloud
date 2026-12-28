// The state of a Say It's play: its game, and what the JIG player hears of it.
//
// The most points are said only once a word was checked. So a student without a microphone, who has to skip them all, loses
// nothing by it. Every change is reported for the teacher's code report, from the start on, so that an activity that was
// opened and not finished shows as one.
// Consumers: ./index.ts, ./view. Cases: ./player.test.tsx.
import { unwrapJi } from "../../../../lib/crash";
import { postToJigPlayer } from "../../../../lib/iframe";
import { SAY_IT_POINTS_EACH } from "../../../../lib/module-body/say-it";
import type { ThemeId } from "../../../../contract/index";
import { setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../shell/play/entry/state";
import type { RawData } from "../body";
import { createGame, interrupt, partOf, type Game, type Word } from "./game/state";

export interface Base extends PlayBase {
  readonly game: Game;
  readonly themeId: ThemeId;
}

/** Tells the JIG player of the points, which it only adds up. */
function createPoints(): (words: readonly Word[]) => void {
  let isSaid = false;
  let given = 0;
  return (words) => {
    if (words.every(({ best }) => best === null)) return;
    const most = words.length * SAY_IT_POINTS_EACH;
    if (!isSaid) postToJigPlayer({ SetMaxPoints: most });
    isSaid = true;
    const earned = Math.round(partOf(words) * most);
    if (earned <= given) return;
    postToJigPlayer({ AddPoints: earned - given });
    given = earned;
  };
}

export function createBase({ moduleId, stableModuleId, playPhase, raw, themeId }: InitFromRawArgs<RawData>): Base {
  const content = unwrapJi(raw.content);
  const { counts_in_score } = content.play_settings;
  const givePoints = createPoints();
  const game = createGame(content, {
    onWords: (words) => {
      if (counts_in_score) givePoints(words);
      const items = words.map(({ item, best, tries, isSkipped }) => ({ item_id: item.id, text: item.text, best_score: best ?? undefined, tries, skipped: isSkipped }));
      postToJigPlayer({ AddCodeSessionInfo: { SayIt: { stable_module_id: stableModuleId, counts_in_score, items } } });
    },
    onDone: () => setPlayPhase(playPhase, { Ending: "Next" }),
  });
  return {
    moduleId,
    stableModuleId,
    playPhase,
    themeId,
    game,
    handlePause: (isPaused) => {
      if (isPaused) interrupt(game);
    },
  };
}
