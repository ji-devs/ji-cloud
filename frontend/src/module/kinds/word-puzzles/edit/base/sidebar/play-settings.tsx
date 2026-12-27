// The Settings tab: what the word list shows and where words run, or when a crossword is checked; then the timer, the
// hints, the sounds and the score. Only the lines of the game that is edited.
//
// Owns: elements/src/module/word-puzzles/edit/settings.ts, as the settings lines that every activity has.
// Consumers: ./settings.tsx. Cases: ./sidebar.test.tsx.
import { Dynamic, type JSX } from "@solidjs/web";
import { untrack, type Component } from "solid-js";
import type { CheckAnswers, Directions, Timer, WordListShows } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { DEFAULT_COUNTDOWN_SECONDS, isRtlLanguage } from "../../../../../../lib/module-body/word-puzzles/domain";
import { createMutable } from "../../../../../../lib/mutable";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { createSettingsButton, customKind, type SettingsButton, type SettingsButtonKind, type SettingsValue } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLineWithLabel, type ModuleSettingsLine } from "../../../../../shell/edit/settings/state";
import { STR_TRY_IT } from "../../strings";
import { goToPreview, setDirections, setPerPlay, updateSettings } from "../actions";
import { perPlayRangeOf, type Base } from "../state";
import styles from "./play-settings.module.css";
import * as icons from "./setting-icons";

const STR_SHOWS = "What should the word list show?";
const STR_ADD_PICTURES = "Add a picture to each word in the Content tab. A word without one shows as text.";
const STR_DIRECTIONS = "Which ways can words run?";
const STR_ONE_DIRECTION = "Keep at least one of across, down and diagonal.";
const STR_CHECK = "When are answers checked?";
const STR_TIMER = "Would you like a timer?";
const STR_HINTS = "Would you like to allow hints?";
const STR_SOUND = "Play a word's sound when it's found?";
const STR_SCORE = "Would you like to show students their score?";
const STR_PER_PLAY = "How many questions per play?";
const STR_PER_PLAY_BUTTON = "picked at random";
const STR_SCORE_TITLE = "How the score works";
const STR_SCORE_TEXT = "Words found ÷ all words, minus 5% for each hint. Students can play again; their best score is kept.";

const SECONDS_IN_MINUTE = 60;
const MAX_MINUTES = 10;

/** A button with a drawing of ./setting-icons.tsx. */
const drawn = (id: string, label: string, Icon: Component): SettingsButtonKind => ({ kind: undefined, id, label, Icon });

const arrow =
  (angle: number): Component =>
  () => <Dynamic component={icons.ArrowIcon} angle={angle} />;

/** The angles are those of a grid that is read from left to right. */
const DIRECTIONS: readonly { readonly direction: keyof Directions; readonly label: string; readonly angle: number }[] = [
  { direction: "across", label: "across", angle: 0 },
  { direction: "down", label: "down", angle: 90 },
  { direction: "diagonal", label: "diagonal", angle: 45 },
  { direction: "backwards", label: "backwards", angle: 180 },
];

const minutesOf = (timer: Timer, countdownSeconds = DEFAULT_COUNTDOWN_SECONDS): number =>
  Math.max(1, Math.floor((typeof timer === "string" ? countdownSeconds : timer.CountDown.seconds) / SECONDS_IN_MINUTE));

const countDown = (minutes: number): Timer => ({ CountDown: { seconds: Math.min(Math.max(minutes, 1), MAX_MINUTES) * SECONDS_IN_MINUTE } });

export function PlaySettings(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const isWordSearch = base.mode.get() === "WordSearch";
  return (
    <div class={styles["root"]}>
      <Settings
        state={{
          lines: [
            ...(base.assessReview ? [perPlayLine(base)] : []),
            ...(isWordSearch ? [showsLine(base), directionsLine(base)] : [checkLine(base)]),
            timerLine(base),
            ...switchLines(base),
          ],
        }}
      />
      <div class={styles["note"]}>
        <strong class={styles["noteTitle"]}>{STR_SCORE_TITLE}</strong>
        {STR_SCORE_TEXT}
      </div>
      <div class={styles["tryIt"]}>
        <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => goToPreview(base)) }}>
          {STR_TRY_IT}
        </ButtonRect>
      </div>
    </div>
  );
}

/** Assess & Review: how many of the bank's questions each play deals. */
function perPlayLine(base: Base): ModuleSettingsLine {
  const [, max] = perPlayRangeOf(base);
  const value: SettingsValue = {
    text: () => String(base.perPlay.signal()),
    handleEvent: (text) => {
      const wanted = Number(text);
      if (Number.isInteger(wanted) && wanted > 0) setPerPlay(base, wanted);
    },
    labelTemplate: { prefix: "Each play has", postfixSingular: `of ${max}`, postfixPlural: `of ${max}` },
    inputKind: "Field",
  };
  return moduleSettingsLineWithLabel(STR_PER_PLAY, [createSettingsButton({ kind: customKind("n_choices", STR_PER_PLAY_BUTTON), active: () => true, value })]);
}

function showsLine(base: Base): ModuleSettingsLine {
  const note = createMutable<string | undefined>(undefined);
  const button = (shows: WordListShows, kind: SettingsButtonKind): SettingsButton =>
    createSettingsButton({
      kind,
      tooltip: shows === "Pictures" ? note : undefined,
      active: () => base.playSettings.signal().word_list_shows === shows,
      onClick: () => {
        updateSettings(base, { word_list_shows: shows });
        // The words of a question bank are not edited here.
        note.setNeq(shows === "Pictures" && !base.assessReview ? STR_ADD_PICTURES : undefined);
      },
    });
  return moduleSettingsLineWithLabel(STR_SHOWS, [
    button("Words", drawn("list-words", "words", icons.WordsIcon)),
    button("Pictures", drawn("list-pictures", "pictures", icons.PicturesIcon)),
    button("SoundOnly", drawn("list-sound", "sound only", icons.SoundIcon)),
    ...(base.assessReview ? [button("Clues", drawn("list-clues", "clues", icons.CluesIcon))] : []),
  ]);
}

function directionsLine(base: Base): ModuleSettingsLine {
  const isRtl = isRtlLanguage(base.topic.get().language);
  return moduleSettingsLineWithLabel(
    STR_DIRECTIONS,
    DIRECTIONS.map(({ direction, label, angle }) => {
      const tooltip = createMutable<string | undefined>(undefined);
      return createSettingsButton({
        kind: drawn(`direction-${direction}`, label, arrow(isRtl ? 180 - angle : angle)),
        active: () => base.playSettings.signal().directions[direction],
        tooltip,
        onClick: () => {
          const isChanged = setDirections(base, { [direction]: !base.playSettings.get().directions[direction] });
          tooltip.setNeq(isChanged ? undefined : STR_ONE_DIRECTION);
        },
      });
    }),
  );
}

function checkLine(base: Base): ModuleSettingsLine {
  const button = (check: CheckAnswers, kind: SettingsButtonKind): SettingsButton =>
    createSettingsButton({ kind, active: () => base.playSettings.signal().check_answers === check, onClick: () => updateSettings(base, { check_answers: check }) });
  return moduleSettingsLineWithLabel(STR_CHECK, [
    button("AtTheEnd", drawn("check-end", "at the end", icons.CheckAtEndIcon)),
    button("AsTheyType", drawn("check-typed", "as they type", icons.CheckAsTypedIcon)),
  ]);
}

function timerLine(base: Base): ModuleSettingsLine {
  const timer = (): Timer => base.playSettings.signal().timer;
  const minutes: SettingsValue = {
    text: () => String(minutesOf(timer(), base.countdownSeconds)),
    handleEvent: (text) => updateSettings(base, { timer: countDown(Number(text)) }),
    labelTemplate: { prefix: "Count down from", postfixSingular: "minute", postfixPlural: "minutes" },
    inputKind: { Select: MAX_MINUTES },
  };
  return moduleSettingsLineWithLabel(STR_TIMER, [
    createSettingsButton({ kind: customKind("time-limit-off", "no timer"), active: () => timer() === "Off", onClick: () => updateSettings(base, { timer: "Off" }) }),
    createSettingsButton({ kind: drawn("count-up", "count up", icons.CountUpIcon), active: () => timer() === "CountUp", onClick: () => updateSettings(base, { timer: "CountUp" }) }),
    createSettingsButton({
      kind: customKind("time-limit", "count down"),
      active: () => typeof timer() !== "string",
      value: minutes,
      onClick: () => {
        // Another press only opens the minutes.
        if (typeof base.playSettings.get().timer === "string") updateSettings(base, { timer: { CountDown: { seconds: base.countdownSeconds } } });
      },
    }),
  ]);
}

function switchLines(base: Base): ModuleSettingsLine[] {
  const line = (label: string, key: "hints" | "play_word_sound" | "show_score", off: SettingsButtonKind, on: SettingsButtonKind): ModuleSettingsLine =>
    moduleSettingsLineWithLabel(label, [
      createSettingsButton({ kind: off, active: () => !base.playSettings.signal()[key], onClick: () => updateSettings(base, { [key]: false }) }),
      createSettingsButton({ kind: on, active: () => base.playSettings.signal()[key], onClick: () => updateSettings(base, { [key]: true }) }),
    ]);
  return [
    line(STR_HINTS, "hints", drawn("hints-off", "no hints", icons.HintsOffIcon), drawn("hints", "allow hints", icons.HintsIcon)),
    line(STR_SOUND, "play_word_sound", customKind("mute", "no sound"), drawn("word-sound", "play the sound", icons.SoundIcon)),
    line(STR_SCORE, "show_score", customKind("score-off", "don't show score"), customKind("score", "show score")),
  ];
}
