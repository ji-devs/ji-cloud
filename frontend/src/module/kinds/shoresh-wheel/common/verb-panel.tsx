// The panel that asks for a verb: its root and its English, and once it is made the verb itself.
//
// Consumers: the games. Cases: ../make-the-verb/make-the-verb.test.tsx, ../build-the-shoresh/build-the-shoresh.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { routedOnCleanup } from "../../../../lib/routed";
import { PanelButtons, PanelCard, PanelMessage, PanelTop, type Tone } from "../../../groups/wheel/stage/panel";
import { StageButton } from "../../../groups/wheel/stage/stage-button";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { PERSONS, TENSES, textOf, type Verb } from "../verbs/conjugate";
import { rootDots } from "../verbs/roots";
import { ShoreshControls, STR_SHORESH } from "../wheel/shoresh-wheel";
import { currentVerb } from "../wheel/state";
import { canTurn, checkVerb, isOpen, pointsFor, verbOf, type VerbCheck } from "./verb-check";
import styles from "./verb-panel.module.css";
import { Legend, VerbText } from "./verb-text";

const STR_HOW = "Turn the ring to the person and the star to the tense, then press Check.";
const STR_GREAT = "Great!";
const STR_PINK = "The pink letters are your root.";
const STR_NOT_YET = "Not yet.";
const STR_WHEEL_SAYS = "The wheel says";
const STR_TRY_AGAIN = "Try again!";
const STR_SHOWN = "The wheel shows it now. The pink letters are the root.";
const STR_CHECK = "Check";
const STR_NEXT = "Next verb";
const STR_FINISH = "See my score";
const STR_WELL_DONE = "Well done!";
const STR_LOOK = "Look at the verb";

const toneOf = ({ asked }: VerbCheck): Tone => {
  const { answer } = asked.signal();
  return answer === "Right" ? "right" : answer === "Wrong" ? "wrong" : "plain";
};

export interface VerbPanelProps {
  /** Read once. */
  readonly check: VerbCheck;
  readonly title: string;
  /** Says what the root means, next to it. */
  readonly withMeaning: boolean;
  /** How far the game is. */
  readonly place: number;
  readonly count: number;
  readonly onNext: () => void;
}

export function VerbPanel(props: VerbPanelProps): JSX.Element {
  const check = untrack(() => props.check);
  const { asked, wheel, player } = check;
  routedOnCleanup(() => player.stop());
  const question = () => asked.signal().question;
  /** Of the verbs with the right English the student made one. */
  const answer = (): Verb => (asked.signal().answer === "Right" ? currentVerb(wheel) : verbOf(question()));
  return (
    <>
      <PanelCard tone={toneOf(check)}>
        <PanelTop title={props.title} count={props.count} done={props.place + (isOpen(asked.signal()) ? 0 : 1)} />
        <p class={styles["root"]}>
          <span lang="he">{`${STR_SHORESH} ${rootDots(question().root)}`}</span>
          {props.withMeaning ? ` · to ${question().root.english}` : ""}
        </p>
        <Show
          when={wheel.showEnglish}
          fallback={
            <p class={styles["hebrew"]} lang="he" dir="rtl" data-testid="shoreshWheel.asked">
              {[...(verbOf(question()).pronoun === undefined ? [] : [PERSONS[question().person]?.pronoun]), TENSES[question().tense].hebrew].join(" · ")}
            </p>
          }
        >
          <p class={styles["english"]} data-testid="shoreshWheel.asked">
            {verbOf(question()).english}
          </p>
        </Show>
        <Show when={!isOpen(asked.signal())} fallback={<p class={styles["how"]}>{STR_HOW}</p>}>
          <VerbText verb={answer()} />
        </Show>
      </PanelCard>
      <Message check={check} />
      <PanelButtons>
        <Show
          when={isOpen(asked.signal())}
          fallback={
            <StageButton color="green" large onClick={() => props.onNext()}>
              {props.place + 1 >= props.count ? STR_FINISH : STR_NEXT}
            </StageButton>
          }
        >
          <StageButton color="blue" large onClick={() => checkVerb(check)}>
            {STR_CHECK}
          </StageButton>
        </Show>
      </PanelButtons>
    </>
  );
}

function Message(props: { readonly check: VerbCheck }): JSX.Element {
  const check = untrack(() => props.check);
  const { asked, wheel } = check;
  const wrong = (): string => {
    const made = currentVerb(wheel);
    if (made.words.length === 0) return `${STR_NOT_YET} ${made.note}`;
    return `${STR_NOT_YET} ${STR_WHEEL_SAYS} “${wheel.showEnglish ? made.english : textOf(made)}”. ${STR_TRY_AGAIN}`;
  };
  const text = (): string => {
    const now = asked.signal();
    if (now.answer === "Wrong") return wrong();
    if (now.answer === "Shown") return STR_SHOWN;
    return [STR_GREAT, ...(pointsFor(now) > 0 ? [`+${pointsFor(now)}.`] : []), STR_PINK].join(" ");
  };
  return (
    <Show when={asked.signal().answer !== "Open"} fallback={<Legend />}>
      <PanelMessage tone={toneOf(check)}>{text()}</PanelMessage>
    </Show>
  );
}

/** Under the wheel. */
export function VerbControls(props: { readonly check: VerbCheck }): JSX.Element {
  const check = untrack(() => props.check);
  return (
    <Show when={isOpen(check.asked.signal())} fallback={<WheelNote>{check.asked.signal().answer === "Right" ? STR_WELL_DONE : STR_LOOK}</WheelNote>}>
      <ShoreshControls wheel={check.wheel} isLive={() => canTurn(check)} />
    </Show>
  );
}
