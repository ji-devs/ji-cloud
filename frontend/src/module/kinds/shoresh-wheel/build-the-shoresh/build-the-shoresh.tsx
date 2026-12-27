// The screen of Build the shoresh: the letter wheel with the places of the root, then the Shoresh wheel.
//
// Consumers: ../game/game.tsx. Cases: build-the-shoresh.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { SHORESH_WHEEL_MODES } from "../../../../lib/module-body/shoresh-wheel";
import { GameWheel, WheelControls } from "../../../groups/wheel/alef-bet/game-wheel";
import { LETTERS } from "../../../groups/wheel/alef-bet/letters";
import { EndCard, PanelButtons, PanelCard, PanelMessage, PanelTop, type Tone } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { SpeakerIcon, StageButton } from "../../../groups/wheel/stage/stage-button";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { STR_KIND } from "../common/kind";
import { canTurn, verbOf } from "../common/verb-check";
import { VerbControls, VerbPanel } from "../common/verb-panel";
import { firstWordOf } from "../verbs/conjugate";
import { rootDots } from "../verbs/roots";
import { ShoreshWheel } from "../wheel/shoresh-wheel";
import styles from "./build-the-shoresh.module.css";
import { addLetter, canTurnLetters, goToVerb, hearLetter, isFinding, maxPoints, next, playAgain, ROOT_LETTERS, type BuildTheShoresh, type Round } from "./state";

const STR_TITLE = SHORESH_WHEEL_MODES.label("BuildTheShoresh");
const STR_FIND = "Find the 3 root letters of";
const STR_HOW = "Turn the wheel to the next root letter, from right to left. Then press Add letter.";
const STR_YES = "Yes!";
const STR_NEXT_LETTER = "Now the next letter.";
const STR_THAT_IS = "That is";
const STR_LOOK = "Look for another letter!";
const STR_BUILT = "You built the shoresh";
const STR_HEAR = "Hear it";
const STR_ADD = "Add letter";
const STR_TURN = "Turn to the Shoresh wheel";
const STR_VERB_TITLE = "Now make the verb";
const STR_WELL_DONE = "Well done!";

export function BuildTheShoreshView(props: { readonly game: BuildTheShoresh }): JSX.Element {
  const game = untrack(() => props.game);
  const { letters, check, env, points, questions, round } = game;
  const isVerb = (): boolean => round.signal()?.part === "Verb";
  return (
    <Stage
      kind={STR_KIND}
      name={STR_TITLE}
      wheel={
        <Show when={isVerb()} fallback={<GameWheel wheel={letters} letterOnly isLive={() => canTurnLetters(game)} onHub={() => hearLetter(game)} />}>
          <ShoreshWheel wheel={check.wheel} isLive={() => canTurn(check)} />
        </Show>
      }
      controls={
        <Show when={round.signal() !== undefined}>
          <Show when={isVerb()} fallback={<Show when={isFinding(round.signal())} fallback={<WheelNote>{STR_WELL_DONE}</WheelNote>}><WheelControls wheel={letters} isLive={() => canTurnLetters(game)} /></Show>}>
            <VerbControls check={check} />
          </Show>
        </Show>
      }
    >
      <Show
        when={round.signal()}
        fallback={<EndCard score={points.signal() / maxPoints(game)} text={`You got ${points.signal()} of ${maxPoints(game)} points.`} onAgain={() => playAgain(game)} onDone={env.onDone} />}
      >
        {(now) => (
          <Show when={now().part === "Verb"} fallback={<LettersPanel game={game} round={now()} />}>
            <VerbPanel check={check} title={STR_VERB_TITLE} withMeaning={false} place={now().place} count={questions.signal().length} onNext={() => next(game)} />
          </Show>
        )}
      </Show>
    </Stage>
  );
}

interface LettersPanelProps {
  readonly game: BuildTheShoresh;
  readonly round: Round;
}

const toneOf = ({ added }: Round): Tone => (added === undefined ? "plain" : added.isRight ? "right" : "wrong");

function LettersPanel(props: LettersPanelProps): JSX.Element {
  const game = untrack(() => props.game);
  const verb = () => verbOf(props.round.question);
  return (
    <>
      <PanelCard tone={toneOf(props.round) === "wrong" ? "wrong" : "plain"}>
        <PanelTop title={STR_TITLE} count={game.questions.signal().length} done={props.round.place} />
        <p class={styles["find"]}>{STR_FIND}</p>
        <p class={styles["word"]} lang="he" data-testid="shoreshWheel.word">
          {firstWordOf(verb())}
        </p>
        <Show when={game.showEnglish}>
          <p class={styles["english"]}>{`${verb().english} · to ${props.round.question.root.english}`}</p>
        </Show>
        <Slots root={props.round.question.root.letters} found={props.round.found} />
      </PanelCard>
      <PanelMessage tone={toneOf(props.round)}>{messageOf(props.round, game.showEnglish)}</PanelMessage>
      <PanelButtons>
        <Show
          when={isFinding(props.round)}
          fallback={
            <StageButton color="green" large onClick={() => goToVerb(game)}>
              {STR_TURN}
            </StageButton>
          }
        >
          <StageButton color="white" onClick={() => hearLetter(game)}>
            <SpeakerIcon />
            {STR_HEAR}
          </StageButton>
          <StageButton color="blue" large onClick={() => addLetter(game)}>
            {STR_ADD}
          </StageButton>
        </Show>
      </PanelButtons>
    </>
  );
}

function messageOf({ added, found, question: { root } }: Round, showEnglish: boolean): string {
  if (found === ROOT_LETTERS) return `${STR_BUILT} ${rootDots(root)}${showEnglish ? `, “${root.english}”` : ""}!`;
  if (added === undefined) return STR_HOW;
  const { text, name } = LETTERS[added.letter];
  return added.isRight ? `${STR_YES} ${text} (${name}) +1. ${STR_NEXT_LETTER}` : `${STR_THAT_IS} ${text} (${name}). ${STR_LOOK}`;
}

/** The places of the root, from right to left. A letter flies to its own from the top of the wheel. */
function Slots(props: { readonly root: string; readonly found: number }): JSX.Element {
  const state = (place: number): string => (place < props.found ? "full" : place === props.found ? "next" : "empty");
  return (
    <div class={styles["slots"]} dir="rtl" role="img" aria-label={`${props.found} of ${ROOT_LETTERS} letters found`}>
      <For each={Array.from({ length: ROOT_LETTERS }, (_, place) => place)}>
        {(place) => (
          <>
            {place > 0 ? <span class={styles["dot"]}>.</span> : null}
            <span class={styles["slot"]} data-state={state(place)} data-testid="shoreshWheel.slot">
              <Show when={place < props.found}>
                <span class={styles["letter"]} style={{ "--place": String(place) }}>
                  {props.root.charAt(place)}
                </span>
              </Show>
            </span>
          </>
        )}
      </For>
    </div>
  );
}
