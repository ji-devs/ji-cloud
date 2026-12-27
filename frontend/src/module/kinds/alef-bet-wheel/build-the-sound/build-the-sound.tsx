// The screen of Build the sound.
//
// Consumers: ../game/game.tsx. Cases: build-the-sound.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { WheelSound } from "../../../../contract/index";
import { ALEF_BET_WHEEL_MODES } from "../../../../lib/module-body/alef-bet-wheel";
import { englishOf, hebrewOf } from "../../../groups/wheel/alef-bet/letters";
import { currentSound } from "../../../groups/wheel/alef-bet/wheel-state";
import { GameWheel, WheelControls } from "../../../groups/wheel/alef-bet/game-wheel";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { Dots, EndCard, PanelButtons, PanelCard, PanelMessage, type Tone } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { SpeakerIcon, StageButton } from "../../../groups/wheel/stage/stage-button";
import { STR_KIND } from "../common/kind";
import styles from "./build-the-sound.module.css";
import { canTurn, check, hearTarget, isOpen, maxPoints, next, playAgain, pointsFor, targetOf, type BuildTheSound } from "./state";

const STR_TITLE = "Make this sound";
const STR_HOW = "Turn the wheel until the middle shows the same sound. Then press Check.";
const STR_GREAT = "Great!";
const STR_NOT_YET = "Not yet. The wheel shows";
const STR_TRY_AGAIN = "Try again!";
const STR_SHOWN = "The wheel shows it now. Listen, and say it too!";
const STR_HEAR = "Hear it";
const STR_CHECK = "Check";
const STR_NEXT = "Next sound";
const STR_FINISH = "See my score";
const STR_WELL_DONE = "Well done!";
const STR_LISTEN = "Listen to the sound";

export function BuildTheSoundView(props: { readonly game: BuildTheSound }): JSX.Element {
  const game = untrack(() => props.game);
  const { wheel, question, targets, points, env } = game;
  const answer = () => question.signal()?.answer;
  const target = (): WheelSound => targetOf(game) ?? currentSound(wheel);
  const isLast = (): boolean => (question.signal()?.place ?? 0) + 1 >= targets.signal().length;
  const tone = (): Tone => (answer() === "Right" ? "right" : answer() === "Wrong" ? "wrong" : "plain");
  return (
    <Stage
      kind={STR_KIND}
      name={ALEF_BET_WHEEL_MODES.label("BuildTheSound")}
      wheel={<GameWheel wheel={wheel} isLive={() => canTurn(game)} onHub={() => hearTarget(game)} />}
      controls={
        <Show when={isOpen(question.signal())} fallback={<Show when={answer()}>{(given) => <WheelNote>{given() === "Shown" ? STR_LISTEN : STR_WELL_DONE}</WheelNote>}</Show>}>
          <WheelControls wheel={wheel} isLive={() => canTurn(game)} />
        </Show>
      }
    >
      <Show
        when={question.signal() !== undefined}
        fallback={<EndCard score={points.signal() / maxPoints(game)} text={`You got ${points.signal()} of ${maxPoints(game)} points.`} onAgain={() => playAgain(game)} onDone={env.onDone} />}
      >
        <PanelCard tone={tone()}>
          <h2 class={styles["title"]}>{STR_TITLE}</h2>
          <span class={styles["hebrew"]} lang="he" data-testid="alefBetWheel.target">
            {hebrewOf(target())}
          </span>
          <Show when={wheel.showEnglish}>
            <span class={styles["english"]}>{englishOf(target())}</span>
          </Show>
          <Dots count={targets.signal().length} done={(question.signal()?.place ?? 0) + (isOpen(question.signal()) ? 0 : 1)} />
        </PanelCard>
        <Message game={game} />
        <PanelButtons>
          <StageButton color="white" onClick={() => hearTarget(game)}>
            <SpeakerIcon />
            {STR_HEAR}
          </StageButton>
          <Show
            when={isOpen(question.signal())}
            fallback={
              <StageButton color="green" large onClick={() => next(game)}>
                {isLast() ? STR_FINISH : STR_NEXT}
              </StageButton>
            }
          >
            <StageButton color="blue" large onClick={() => check(game)}>
              {STR_CHECK}
            </StageButton>
          </Show>
        </PanelButtons>
      </Show>
    </Stage>
  );
}

function Message(props: { readonly game: BuildTheSound }): JSX.Element {
  const { wheel, question } = untrack(() => props.game);
  const points = (): string => {
    const now = question.signal();
    const earned = now === undefined ? 0 : pointsFor(now);
    return earned > 0 ? ` +${earned}` : "";
  };
  const text = (): string => {
    switch (question.signal()?.answer) {
      case "Right":
        return `${STR_GREAT}${points()}`;
      case "Wrong":
        return `${STR_NOT_YET} ${hebrewOf(currentSound(wheel))}. ${STR_TRY_AGAIN}`;
      case "Shown":
        return STR_SHOWN;
      default:
        return STR_HOW;
    }
  };
  const tone = (): Tone => {
    const answer = question.signal()?.answer;
    return answer === "Right" ? "right" : answer === "Wrong" ? "wrong" : "plain";
  };
  return <PanelMessage tone={tone()}>{text()}</PanelMessage>;
}
