// The sidebar of the settings step: the instructions, the settings of the puzzle, and the way to the preview.
//
// Owns: entry/module/word-puzzles/edit/src/base/sidebar/settings.rs. Consumers: ./sidebar.tsx.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { Timer } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { InstructionsEditor } from "../../../../../systems/instructions/editor/editor";
import { createInstructionsEditor } from "../../../../../systems/instructions/editor/state";
import { DEFAULT_COUNTDOWN_SECONDS } from "../../../../../../lib/module-body/word-puzzles/domain";
import { STR_AR_PER_PLAY, STR_AR_PER_PLAY_HELP, STR_TRY_IT } from "../../strings";
import { goToPreview, setDirections, setPerPlay, updateSettings } from "../actions";
import { modifyContent, perPlayRangeOf, saveContent, type Base } from "../state";
import { WpSettings, type PerPlay, type TimerKind } from "./wp-settings";
import { WpSidebarLayout } from "./wp-sidebar-layout";

const SECONDS_IN_MINUTE = 60;
const MAX_MINUTES = 10;

function timerOf(kind: TimerKind, countdownSeconds: number): Timer {
  if (kind === "off") return "Off";
  return kind === "up" ? "CountUp" : { CountDown: { seconds: countdownSeconds } };
}

function timerKind(timer: Timer): TimerKind {
  if (timer === "Off") return "off";
  return timer === "CountUp" ? "up" : "down";
}

const minutesOf = (timer: Timer): number => Math.floor((typeof timer === "string" ? DEFAULT_COUNTDOWN_SECONDS : timer.CountDown.seconds) / SECONDS_IN_MINUTE);

const countDown = (minutes: number): Timer => ({ CountDown: { seconds: Math.min(Math.max(Math.round(minutes), 1), MAX_MINUTES) * SECONDS_IN_MINUTE } });

export function Settings(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const settings = base.playSettings.signal;
  const [min, max, step] = perPlayRangeOf(base);
  const perPlay = (): PerPlay => ({
    value: base.perPlay.signal(),
    min,
    max,
    step,
    label: STR_AR_PER_PLAY,
    help: STR_AR_PER_PLAY_HELP,
    onChange: (value) => setPerPlay(base, Math.max(Math.round(value), 0)),
  });
  const instructions = createInstructionsEditor(
    base.instructions,
    {
      save: (value, alsoHistory) => {
        // A deleted text is not one that was never written: it does not follow the topic any more.
        const isDeleted = value.text === null && base.instructions.get().text !== null;
        const instructions = isDeleted ? { ...value, text: "" } : value;
        base.instructions.set(instructions);
        (alsoHistory ? modifyContent : saveContent)(base.history, (content) => {
          content.base.instructions = instructions;
        });
      },
    },
    "Instructions",
  );
  return (
    <WpSidebarLayout
      hasBottom
      bottom={
        <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => goToPreview(base)) }}>
          {STR_TRY_IT}
        </ButtonRect>
      }
    >
      <WpSettings
        perPlay={base.assessReview ? perPlay() : undefined}
        language={base.topic.signal().language}
        directions={settings().directions}
        shows={settings().word_list_shows}
        timer={timerKind(settings().timer)}
        minutes={minutesOf(settings().timer)}
        hints={settings().hints}
        sound={settings().play_word_sound}
        score={settings().show_score}
        input={settings().crossword_input}
        check={settings().check_answers}
        instructions={
          <div>
            <InstructionsEditor state={instructions} />
          </div>
        }
        onDirection={(direction, isOn) => setDirections(base, { [direction]: isOn })}
        onShows={(word_list_shows) => updateSettings(base, { word_list_shows })}
        onTimer={(timer) => updateSettings(base, { timer: timerOf(timer, base.countdownSeconds) })}
        onMinutes={(minutes) => updateSettings(base, { timer: countDown(minutes) })}
        onHints={(hints) => updateSettings(base, { hints })}
        onSound={(play_word_sound) => updateSettings(base, { play_word_sound })}
        onScore={(show_score) => updateSettings(base, { show_score })}
        onInput={(crossword_input) => updateSettings(base, { crossword_input })}
        onCheck={(check_answers) => updateSettings(base, { check_answers })}
      />
    </WpSidebarLayout>
  );
}
