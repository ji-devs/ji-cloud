// The screen of the balloon games: what to pop, the balloons under it, and what is said about the last one.
//
// Consumers: ../game/game.tsx. Cases: balloons.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { ALEF_BET_WHEEL_MODES } from "../../../../lib/module-body/alef-bet-wheel";
import { routedOnCleanup } from "../../../../lib/routed";
import { englishOf, hebrewOf } from "../../../groups/wheel/alef-bet/letters";
import { GameWheel } from "../../../groups/wheel/alef-bet/game-wheel";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { EndCard, PanelCard } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { SpeakerIcon, StageButton } from "../../../groups/wheel/stage/stage-button";
import { BalloonLight, BalloonView } from "./balloon";
import { STR_KIND } from "../common/kind";
import styles from "./balloons.module.css";
import type { BalloonMode } from "./deal";
import { finishRound, hearTarget, nextRound, roundOf, score, start, stopBalloons, toPop, type Balloons } from "./state";

const STR_READY = "Ready?";
const STR_START = "Start";
const STR_HEAR = "Hear it";
const STR_TIME = "Time";
const STR_POPPED = "Popped";
const STR_FINISH = "Finish round";
const STR_AGAIN = "Spin again";
const STR_NOTE_POP = "Pop the balloons!";

interface Words {
  readonly how: string;
  readonly ask: string;
  readonly picks: string;
}

const WORDS: Readonly<Record<BalloonMode, Words>> = {
  LetterBalloons: { how: "The wheel picks a letter. Pop every balloon with that letter before it floats past the line!", ask: "Pop every", picks: "The wheel picks a letter" },
  WordBalloons: { how: "The wheel picks a sound. Pop the words that start with it before they float past the line!", ask: "Pop words that start with", picks: "The wheel picks a sound" },
  PictureBalloons: { how: "The wheel picks a sound. Pop the pictures whose Hebrew names start with it, until the time is up!", ask: "Pop pictures that start with", picks: "The wheel picks a sound" },
};

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const result = (popped: number, all: number): string => `You popped ${popped} of ${all} ${all === 1 ? "balloon" : "balloons"}.`;

export function BalloonsView(props: { readonly game: Balloons }): JSX.Element {
  const game = untrack(() => props.game);
  const { mode, wheel, phase, points, missed, env, place, popped } = game;
  const words = WORDS[mode];
  routedOnCleanup(() => stopBalloons(game));
  const note = (): string | undefined => {
    if (phase.signal() === "Popping") return STR_NOTE_POP;
    return phase.signal() === "Over" || phase.signal() === "RoundOver" ? undefined : words.picks;
  };
  return (
    <Stage
      kind={STR_KIND}
      name={ALEF_BET_WHEEL_MODES.label(mode)}
      wheel={<GameWheel wheel={wheel} letterOnly={mode === "LetterBalloons"} isLive={() => false} onHub={() => hearTarget(game)} />}
      controls={<Show when={note()}>{(text) => <WheelNote>{text()}</WheelNote>}</Show>}
    >
      <Show when={phase.signal() === "Ready"}>
        <PanelCard tone="plain">
          <div class={styles["card"]}>
            <h2 class={styles["title"]}>{STR_READY}</h2>
            <p class={styles["text"]}>{words.how}</p>
            <StageButton color="blue" large onClick={() => start(game)}>
              {STR_START}
            </StageButton>
          </div>
        </PanelCard>
      </Show>
      <Show when={phase.signal() === "Popping"}>
        <Sky game={game} />
      </Show>
      <Show when={phase.signal() === "RoundOver"}>
        <PanelCard tone="plain">
          <div class={styles["card"]}>
            <h2 class={styles["title"]}>{`Round ${place.signal() + 1} done!`}</h2>
            <p class={styles["text"]} role="status">{`You popped ${popped.signal()} of ${toPop(roundOf(game))}. Ready for round ${place.signal() + 2}?`}</p>
            <StageButton color="blue" large onClick={() => nextRound(game)}>
              {STR_AGAIN}
            </StageButton>
          </div>
        </PanelCard>
      </Show>
      <Show when={phase.signal() === "Over"}>
        <EndCard score={score(game)} text={result(points.signal(), points.signal() + missed.signal())} onAgain={() => start(game)} onDone={env.onDone} />
      </Show>
    </Stage>
  );
}

function Sky(props: { readonly game: Balloons }): JSX.Element {
  const game = untrack(() => props.game);
  const { mode, wheel, balloons, toast, timeLeft, timeLimit, popped, speed } = game;
  return (
    <div class={styles["sky"]}>
      <BalloonLight />
      <For each={balloons.signal()}>{(balloon) => <BalloonView game={game} balloon={balloon} />}</For>
      <div class={styles["line"]} />
      <div class={styles["head"]}>
        <Show when={roundOf(game)}>
          {(round) => (
            <div class={styles["ask"]}>
              <span class={styles["words"]}>{WORDS[mode].ask}</span>
              <span class={styles["hebrew"]} lang="he" data-testid="alefBetWheel.target">
                {hebrewOf(round().target)}
              </span>
              <Show when={wheel.showEnglish && mode !== "LetterBalloons"}>
                <span class={styles["english"]}>{englishOf(round().target)}</span>
              </Show>
              <button type="button" class={styles["hear"]} aria-label={STR_HEAR} onClick={() => hearTarget(game)}>
                <SpeakerIcon />
              </button>
            </div>
          )}
        </Show>
        <div class={styles["count"]}>
          <span class={styles["label"]}>{timeLimit === undefined ? STR_POPPED : STR_TIME}</span>
          <span class={styles["number"]} data-testid="alefBetWheel.count">
            {timeLimit === undefined ? `${popped.signal()} / ${toPop(roundOf(game))}` : clock(timeLeft.signal())}
          </span>
        </div>
      </div>
      <div class={styles["toasts"]} role="status">
        <Show when={toast.signal()} keyed>
          {(said) => (
            <span class={styles["toast"]} data-good={said.isGood ? "true" : "false"}>
              <span class={styles["said"]} lang="he">
                {said.text}
              </span>
              {said.note}
              <Show when={said.start}>
                {(start) => (
                  <>
                    <span class={styles["said"]} lang="he">
                      {hebrewOf(start())}
                    </span>
                    {wheel.showEnglish ? englishOf(start()) : ""}
                  </>
                )}
              </Show>
            </span>
          )}
        </Show>
      </div>
      <Show when={speed === 0}>
        <div class={styles["finish"]}>
          <StageButton color="blue" onClick={() => finishRound(game)}>
            {STR_FINISH}
          </StageButton>
        </div>
      </Show>
    </div>
  );
}
