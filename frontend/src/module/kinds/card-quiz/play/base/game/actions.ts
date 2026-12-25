// The course of a Card Quiz game: the rounds, what an answer does, and the end.
//
// Owns: entry/module/card-quiz/play/src/base/game/actions.rs, and Game::new of game/state.rs.
// Consumers: game.tsx, ../state.ts. Cases: actions.test.ts.
import { createAsyncLoader, type Run } from "../../../../../../lib/async-loader";
import { audioMixer, audioPathLib, audioPathNegative, audioPathPositive, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { index, unwrapJi } from "../../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../../../lib/module-body/body";
import { createMutable } from "../../../../../../lib/mutable";
import type { Random } from "../../../../../../lib/random";
import { wait } from "../../../../../../lib/wait";
import { error as toastError } from "../../../../../../ui/toasts/toasts";
import { questionId } from "../../../../../groups/cards/play/assess-review";
import { areExchangeable } from "../../../../../groups/cards/play/same-card";
import { createAudioSlot } from "../../../../../shell/play/audio-slot";
import { isBehindInstructions, setPlayPhase } from "../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../shell/play/log";
import { MAX_POINTS_PER_ITEM } from "../../../../../shell/play/scoring";
import { SUCCESS_TIME, WRONG_TIME } from "../../../config";
import type { Base } from "../state";
import { createRound, type CardPairId, type Game, type Round } from "./state";

const STR_SAVE_ERROR = "Error saving progress";

/** Deals the first round. Needs at least one pair. */
export function createGame(base: Base, random: Random): Game {
  const game: Game = {
    base,
    audio: createAudioSlot(),
    transition: createAsyncLoader(),
    random,
    remaining: [],
    used: [],
    current: createMutable<Round | undefined>(undefined),
    roundsPlayed: 0,
  };
  resetDeck(game);
  next(game);
  return game;
}

/** The next round, or the end after the last one. */
export function next(game: Game): void {
  const { base } = game;
  game.audio.set(undefined);

  if (game.roundsPlayed >= Math.max(base.settings.n_rounds, 1)) {
    endGame(base);
    return;
  }
  if (game.remaining.length === 0) {
    logInfo("deck finished, re-shuffling!");
    resetDeck(game);
  }
  const round = createRound(game);
  game.current.set(round);
  game.roundsPlayed += 1;
  const { pairId } = round.target;
  const question = questionId(base.questionIds, pairId);
  base.playReport.rounds.push({ card_index: pairId, failed_tries: 0, ...(question === undefined ? {} : { question_id: question }) });
  logInfo(`playing round ${game.roundsPlayed} of ${base.settings.n_rounds}`);
}

/** The report goes to the JIG player, then the feedback shows or the player moves on. */
function endGame(base: Base): void {
  if (!postToJigPlayer({ AddCodeSessionInfo: { CardQuiz: base.playReport } }).ok) {
    toastError(STR_SAVE_ERROR);
    logInfo(STR_SAVE_ERROR);
  }
  if (moduleAssistHasContent(base.endFeedback)) {
    base.feedback.set(base.endFeedback);
    return;
  }
  base.phase.set({ kind: "Ending" });
  setPlayPhase(base.playPhase, { Ending: "Next" });
}

/** A new deck of every pair, shuffled; in an Assess & Review JIG the dealt pairs, in deal order. */
export function resetDeck(game: Game): void {
  const { dealt, rawPairs } = game.base;
  game.remaining =
    dealt === undefined
      ? game.random.shuffle(rawPairs.map((pair, pairId): CardPairId => ({ pair, pairId })))
      : dealt.map((pairId): CardPairId => ({ pair: index(rawPairs, pairId), pairId })).reverse();
  game.used = [];
  game.current.set(undefined);
}

/** The student's answer: the choice of the pair `pairId`. */
export function evaluate(game: Game, pairId: number, { phase, wrong }: Round): void {
  if (phase.get() !== "Waiting" || wrong.get().includes(pairId) || isBehindInstructions(game.base)) return;
  const round = game.current.get();
  if (round === undefined) return;

  const { rawPairs } = game.base;
  // A choice that shows the same as the right one is right too, and so is another answer to the same question.
  if (pairId === round.target.pairId || areExchangeable(index(rawPairs, pairId), index(rawPairs, round.target.pairId))) {
    phase.set({ correct: pairId });
    postToJigPlayer({ AddPoints: calculatePointCount(lastReport(game).failed_tries) });
    game.transition.load(async (run) => {
      const successTime = wait(SUCCESS_TIME);
      await run(Promise.all([successTime, playSuccess(game, round, pairId, run)]));
      if (game.current.get() === round) next(game);
    });
  } else {
    answerWrong(game, pairId, round);
  }
}

function lastReport(game: Game): { failed_tries: number } {
  return unwrapJi(game.base.playReport.rounds.at(-1));
}

function playUntilEnded(game: Game, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  game.audio.set(handle);
  return ended;
}

/** The choice's audio, then a positive sound, unless the student plays another one meanwhile. */
async function playSuccess(game: Game, round: Round, pairId: number, run: Run): Promise<void> {
  const choice = round.others.find((other) => other.pairId === pairId);
  if (choice === undefined) return;
  const { audio } = choice.card;
  if (audio !== null && (await run(playUntilEnded(game, audioPathLib(audio)))) === "dropped") return;
  await run(playUntilEnded(game, audioPathPositive(audioMixer.getRandomPositive())));
}

/** The card shows red for a moment, then turns over. Meanwhile another one can be chosen. */
function answerWrong(game: Game, pairId: number, { others, wrong, turned }: Round): void {
  // A negative sound, then the choice's audio.
  game.audio.set(
    audioMixer.playOnEnded(audioPathNegative(audioMixer.getRandomNegative()), false, () => {
      const audio = others.find((other) => other.pairId === pairId)?.card.audio ?? null;
      if (audio !== null) game.audio.set(audioMixer.play(audioPathLib(audio), false));
    }),
  );
  lastReport(game).failed_tries += 1;
  wrong.update((before) => [...before, pairId]);
  void wait(WRONG_TIME).then(() => turned.update((before) => [...before, pairId]));
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}
