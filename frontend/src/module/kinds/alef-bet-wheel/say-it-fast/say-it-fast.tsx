// The screen of Say it fast.
//
// Consumers: ../game/game.tsx. Cases: say-it-fast.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { ALEF_BET_WHEEL_MODES } from "../../../../lib/module-body/alef-bet-wheel";
import { routedOnCleanup } from "../../../../lib/routed";
import { GameWheel } from "../../../groups/wheel/alef-bet/game-wheel";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { EndCard, PanelButtons, PanelCard } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { StageButton } from "../../../groups/wheel/stage/stage-button";
import { STR_KIND } from "../common/kind";
import styles from "./say-it-fast.module.css";
import { saidIt, score, skip, start, stopClock, type SayItFast } from "./state";

const STR_SECONDS = "seconds";
const STR_SAID = "Sounds said";
const STR_OUT_LOUD = "Say it out loud!";
const STR_THEN_TAP = "Read the middle of the wheel, then tap “I said it”.";
const STR_I_SAID_IT = "I said it";
const STR_SKIP = "Skip";
const STR_START = "Start";
const STR_READY = "Ready?";
const STR_NOTE_READY = "The wheel picks the sounds";
const STR_NOTE_SAYING = "Say the sound in the middle!";
const STR_NOTE_OVER = "Time is up!";

/** From this many seconds on the clock is red. */
const HURRY = 5;
const CLOCK_RADIUS = 64;
const CLOCK_LENGTH = 2 * Math.PI * CLOCK_RADIUS;

const NOTES = { Ready: STR_NOTE_READY, Saying: STR_NOTE_SAYING, Over: STR_NOTE_OVER } as const;

const sounds = (count: number): string => (count === 1 ? "1 sound" : `${count} sounds`);

export function SayItFastView(props: { readonly game: SayItFast }): JSX.Element {
  const game = untrack(() => props.game);
  const { wheel, phase, timeLeft, timeLimit, said, allowSkip, env } = game;
  routedOnCleanup(() => stopClock(game));
  return (
    <Stage
      kind={STR_KIND}
      name={ALEF_BET_WHEEL_MODES.label("SayItFast")}
      wheel={<GameWheel wheel={wheel} isLive={() => false} onHub={() => undefined} />}
      controls={<WheelNote>{NOTES[phase.signal()]}</WheelNote>}
    >
      <Show when={phase.signal() === "Ready"}>
        <PanelCard tone="plain">
          <div class={styles["ready"]}>
            <SpeechIcon />
            <h2 class={styles["title"]}>{STR_READY}</h2>
            <p class={styles["text"]}>{`Say each sound the wheel shows, out loud. How many can you say in ${timeLimit} seconds?`}</p>
            <StageButton color="blue" large onClick={() => start(game)}>
              {STR_START}
            </StageButton>
          </div>
        </PanelCard>
      </Show>
      <Show when={phase.signal() === "Saying"}>
        <div class={styles["numbers"]}>
          <div class={styles["clock"]} role="timer" data-hurry={timeLeft.signal() <= HURRY ? "true" : "false"}>
            <svg class={styles["dial"]} viewBox="0 0 150 150" aria-hidden="true">
              <circle cx="75" cy="75" r={CLOCK_RADIUS} fill="#fff" stroke="#e4d6ff" stroke-width="14" />
              <circle
                class={styles["left"]}
                cx="75"
                cy="75"
                r={CLOCK_RADIUS}
                fill="none"
                stroke-width="14"
                stroke-linecap="round"
                stroke-dasharray={`${(CLOCK_LENGTH * timeLeft.signal()) / timeLimit} ${CLOCK_LENGTH}`}
                transform="rotate(-90 75 75)"
              />
            </svg>
            <span class={styles["number"]}>{timeLeft.signal()}</span>
            <span class={styles["unit"]}>{STR_SECONDS}</span>
          </div>
          <div class={styles["said"]}>
            <span class={styles["unit"]}>{STR_SAID}</span>
            <span class={styles["count"]} data-testid="alefBetWheel.said">
              {said.signal()}
            </span>
          </div>
        </div>
        <div class={styles["prompt"]}>
          <SpeechIcon />
          <div>
            <h2 class={styles["title"]}>{STR_OUT_LOUD}</h2>
            <p class={styles["text"]}>{STR_THEN_TAP}</p>
          </div>
        </div>
        <PanelButtons>
          <Show when={allowSkip}>
            <StageButton color="white" onClick={() => skip(game)}>
              {STR_SKIP}
            </StageButton>
          </Show>
          <StageButton color="green" large onClick={() => saidIt(game)}>
            {STR_I_SAID_IT}
          </StageButton>
        </PanelButtons>
      </Show>
      <Show when={phase.signal() === "Over"}>
        <EndCard score={score(game)} text={`You said ${sounds(said.signal())} in ${timeLimit} seconds.`} onAgain={() => start(game)} onDone={env.onDone} />
      </Show>
    </Stage>
  );
}

function SpeechIcon(): JSX.Element {
  return (
    <svg class={styles["speech"]} viewBox="0 0 76 76" aria-hidden="true">
      <circle cx="38" cy="38" r="38" fill="#0b7a70" />
      <path d="M22 24h32a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H40l-10 9v-9h-8a6 6 0 0 1-6-6V30a6 6 0 0 1 6-6z" fill="#fff" />
      <path d="M27 37h.1M38 37h.1M49 37h.1" fill="none" stroke="#0b7a70" stroke-width="6" stroke-linecap="round" />
    </svg>
  );
}
