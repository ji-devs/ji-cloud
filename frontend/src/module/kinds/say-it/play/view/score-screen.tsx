// The score of a try, with the teacher's recording and the student's own to compare.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Audio } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../ui/direction";
import { Icon } from "../../common/icons";
import { Card, Score, Word } from "../../common/stage";
import { notYetFor, STR_PASSED, textOr } from "../../common/texts";
import { goOn, hearMyself, hearTeacher, say, triesLeft, wordNow, type Game, type Screen } from "../game/state";
import { waveformOf } from "../game/waveform";
import { Bars } from "./bars";
import type { SayScreenProps } from "./say-screen";
import styles from "./view.module.css";

const STR_TEACHER = "Teacher";
const STR_ME = "Me";
const STR_HEAR_TEACHER = "Hear the teacher";
const STR_HEAR_ME = "Hear myself";
const STR_STOP = "Stop";
const STR_AGAIN = "Try again";
const STR_NEXT = "Next";
const STR_LAST = "Finish";
/** After the last try. The teacher's words for a score that is not enough yet ask for another one. */
const STR_NO_MORE_TRIES = "Good try! Let's go on.";

const BARS = 44;

type Scored = Extract<Screen, { readonly kind: "scored" }>;

/** Read once, all of them. */
export function ScoreScreen(props: SayScreenProps & { readonly result: Scored }): JSX.Element {
  const { game, item, result } = untrack(() => ({ ...props }));
  const { passed, not_yet, play_settings } = game.content;
  const left = (): number => {
    const word = wordNow(game);
    return word === undefined ? 0 : triesLeft(game, word);
  };
  const isClose = result.score * 2 >= (play_settings.pass_mark ?? 0);
  const feedback = (): string => (result.isPassed ? textOr(passed, STR_PASSED) : left() > 0 ? textOr(not_yet, notYetFor(item.audio !== null, isClose)) : STR_NO_MORE_TRIES);
  let next: HTMLButtonElement | undefined;
  routedOnSettled(() => next?.focus({ preventScroll: true }));
  return (
    <>
      <Card>
        <div class={styles["scored"]}>
          <div class={styles["verdict"]}>
            <Score score={result.score} isPassed={result.isPassed} />
            <p class={styles["feedback"]} role="status" dir={DIR_AUTO} data-testid="sayIt.feedback">
              {feedback()}
            </p>
          </div>
          <div class={styles["compare"]}>
            <Word item={item} isSmall />
            <Show when={item.audio}>
              {(audio) => <Recording game={game} sound="teacher" name={STR_TEACHER} label={STR_HEAR_TEACHER} color="blue" source={audio()} onPress={() => hearTeacher(game)} />}
            </Show>
            <Recording game={game} sound="me" name={STR_ME} label={STR_HEAR_ME} color="red" source={result.recording} onPress={() => hearMyself(game)} />
          </div>
        </div>
      </Card>
      <div class={styles["actions"]}>
        <Show when={left() > 0} fallback={<span />}>
          <button type="button" class={styles["second"]} data-testid="sayIt.again" onClick={() => void say(game)}>
            <Icon name="mic" class={styles["micIcon"]} />
            {STR_AGAIN}
            <span class={styles["left"]}>{`· ${left()} ${left() === 1 ? "try" : "tries"} left`}</span>
          </button>
        </Show>
        <NextButton game={game} ref={(button) => { next = button; }} />
      </div>
    </>
  );
}

/** Goes on to the next word, or to the end. */
export function NextButton(props: { readonly game: Game; readonly ref?: (button: HTMLButtonElement) => void }): JSX.Element {
  const isLast = (): boolean => props.game.at.signal() + 1 === props.game.words.signal().length;
  return (
    <button ref={(button) => props.ref?.(button)} type="button" class={styles["main"]} data-testid="sayIt.next" onClick={() => goOn(props.game)}>
      {isLast() ? STR_LAST : STR_NEXT}
      <Icon name="next" class={styles["nextIcon"]} />
    </button>
  );
}

interface RecordingProps {
  /** Read once, as are the sound, the color and the source. */
  readonly game: Game;
  readonly sound: "teacher" | "me";
  readonly name: string;
  readonly label: string;
  readonly color: "blue" | "red";
  readonly source: Audio | File;
  readonly onPress: () => void;
}

function Recording(props: RecordingProps): JSX.Element {
  const { playing } = untrack(() => props.game.sounds);
  const bars = createMutable<readonly number[]>([]);
  let isGone = false;
  routedOnCleanup(() => { isGone = true; });
  void waveformOf(untrack(() => props.source), BARS).then((shape) => {
    if (!isGone) bars.set(shape);
  });
  const isPlaying = (): boolean => playing.signal() === props.sound;
  return (
    <div class={styles["recording"]} data-color={props.color}>
      <button type="button" aria-label={isPlaying() ? STR_STOP : props.label} data-testid={`sayIt.play.${props.sound}`} onClick={() => props.onPress()}>
        <Icon name={isPlaying() ? "stop" : "play"} class={styles["playIcon"]} />
      </button>
      <span class={styles["whose"]}>{props.name}</span>
      <Bars color={props.color} bars={bars.signal()} />
    </div>
  );
}
