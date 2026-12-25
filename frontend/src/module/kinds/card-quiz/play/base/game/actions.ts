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
import { error as toastError } from "../../../../../../ui/toasts/toasts";
import { questionId } from "../../../../../groups/cards/play/assess-review";
import { areExchangeable } from "../../../../../groups/cards/play/same-card";
import { createAudioSlot } from "../../../../../shell/play/audio-slot";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../shell/play/log";
import { MAX_POINTS_PER_ITEM } from "../../../../../shell/play/scoring";
import { SUCCESS_TIME } from "../../../config";
import type { Base } from "../state";
import { createRound, type CardPairId, type CurrentPhase, type Game, type Round } from "./state";

const STR_SAVE_ERROR = "Error saving progress";

/** Game::new: deals the first round, or ends at once when there is none. */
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

  // Legacy behavior: entry/module/card-quiz/play/src/base/game/actions.rs:33-35 (PB-Q-card-quiz-26): without rounds the game
  // is over before the first one, while the module still loads.
  if (game.roundsPlayed >= base.settings.n_rounds) {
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

/**
 * The student's answer: the choice of the pair `pairId`.
 * Legacy behavior: entry/module/card-quiz/play/src/base/game/actions.rs:119-128 (PB-Q-card-quiz-30): the play phase is not
 * checked, so the choices work behind the instructions too.
 */
export function evaluate(game: Game, pairId: number, { phase }: Round): void {
  if (phase.get() !== "Waiting") return;
  const round = game.current.get();
  if (round === undefined) return;

  const { rawPairs } = game.base;
  // A choice that shows the same as the right one is right too, and so is another answer to the same question.
  if (pairId === round.target.pairId || areExchangeable(index(rawPairs, pairId), index(rawPairs, round.target.pairId))) {
    phase.set({ correct: pairId });
    postToJigPlayer({ AddPoints: calculatePointCount(lastReport(game).failed_tries) });
    game.transition.load(async (run) => {
      const successTime = new Promise((resolve) => setTimeout(resolve, SUCCESS_TIME));
      await run(Promise.all([successTime, playSuccess(game, round, pairId, run)]));
      if (game.current.get() === round) next(game);
    });
  } else {
    queueMicrotask(() => answerWrong(game, pairId, phase));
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

/**
 * The choice's audio, then a positive sound.
 * Legacy behavior: entry/module/card-quiz/play/src/base/game/actions.rs:158-160 (PB-C10-cardquiz-success-cut): when the
 * first one is stopped, the second does not play.
 */
async function playSuccess(game: Game, round: Round, pairId: number, run: Run): Promise<void> {
  const choice = round.others.find((other) => other.pairId === pairId);
  if (choice === undefined) return;
  const { audio } = choice.card;
  if (audio !== null && (await run(playUntilEnded(game, audioPathLib(audio)))) === "dropped") return;
  await run(playUntilEnded(game, audioPathPositive(audioMixer.getRandomPositive())));
}

/** Runs in the next microtask, as a spawned future. */
function answerWrong(game: Game, pairId: number, phase: Round["phase"]): void {
  // A negative sound, then the choice's audio.
  game.audio.set(
    audioMixer.playOnEnded(audioPathNegative(audioMixer.getRandomNegative()), false, () => {
      const audio = game.current.get()?.others.find((other) => other.pairId === pairId)?.card.audio ?? null;
      if (audio !== null) game.audio.set(audioMixer.play(audioPathLib(audio), false));
    }),
  );
  // Legacy behavior: entry/module/card-quiz/play/src/base/game/actions.rs:204-212 (PB-Q-card-quiz-24, PB-Q-card-quiz-25): the
  // wrong phase is over at once, so it never shows, and the same wrong choice counts again.
  const wrong: CurrentPhase = { wrong: pairId };
  phase.set(wrong);
  lastReport(game).failed_tries += 1;
  game.current.get()?.incorrectChoices.push(pairId);
  phase.set("Waiting");
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}
