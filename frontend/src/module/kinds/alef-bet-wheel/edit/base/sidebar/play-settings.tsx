// The Settings tab: only the lines of the game that is edited.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { AlefBetWheelPlaySettings, BalloonSpeed } from "../../../../../../contract/index";
import { createSettingsButton, customKind, type SettingsButtonKind } from "../../../../../shell/edit/settings/button/state";
import { drawn, eitherLine } from "../../../../../shell/edit/settings/either-line";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLineWithLabel, type ModuleSettingsLine } from "../../../../../shell/edit/settings/state";
import { limitedTriesLine, numberLine, showEnglishLine } from "../../../../../groups/wheel/edit/settings-lines";
import { BANK_SIZE } from "../../../common/word-bank";
import { updateSettings, type Base } from "../state";
import { ButtonIcon, NoSkipIcon, NumberIcon, PairIcon, SkipIcon, SliderIcon, SoundIcon, SpeedIcon } from "./setting-icons";

const STR_ENGLISH = "Show how each sound is read in English?";
const STR_SOUNDS = "Play each sound when the wheel stops?";
const STR_SAID_SOUNDS = "Play the right sound after “I said it”?";
const STR_ON_TAP = "only on tap";
const STR_DO_NOT_PLAY = "don't play it";
const STR_PLAY = "play it";
const STR_HOW_MANY_SOUNDS = "How many sounds?";
const STR_RANDOM = "random sounds";
const STR_HOW_MANY_WORDS = "How many starter words?";
const STR_STARTER = "starter words";
const STR_TRIES = "How many tries for each sound?";
const STR_TIME = "How much time?";
const STR_SKIP = "Can students skip a sound?";
const STR_NO_SKIP = "no";
const STR_WITH_SKIP = "with Skip";
const STR_BLEND = "How do students blend the sounds?";
const STR_BUTTON = "tap a button";
const STR_SLIDER = "drag a slider";
const STR_WORDS = "Play the whole word once it is read?";
const STR_POPPED_WORDS = "Play your recording when a balloon is tapped?";
const STR_HOW_MANY_ROUNDS = "How many rounds?";
const STR_ROUNDS = "rounds";
const STR_SPEED = "How fast do the balloons float?";
const STR_TRICKY_LETTERS = "Add letters that look alike?";
const STR_TRICKY_WORDS = "Add words that start almost the same?";
const STR_TRICKY_PICTURES = "Add pictures that start almost the same?";
const STR_EASIER = "no, easier";
const STR_TRICKIER = "yes, trickier";

const MAX_SOUNDS = 20;
const MAX_ROUNDS = 10;
const TIMES = [
  { seconds: 30, label: "30 seconds" },
  { seconds: 60, label: "1 minute" },
  { seconds: 120, label: "2 minutes" },
] as const;

const SPEEDS: readonly { readonly speed: BalloonSpeed; readonly label: string; readonly step: 1 | 2 | 3 }[] = [
  { speed: "Slow", label: "slow", step: 1 },
  { speed: "Medium", label: "medium", step: 2 },
  { speed: "Fast", label: "fast", step: 3 },
];

type Switch = { [Key in keyof AlefBetWheelPlaySettings]: AlefBetWheelPlaySettings[Key] extends boolean ? Key : never }[keyof AlefBetWheelPlaySettings];

const switchLine = (base: Base, label: string, key: Switch, off: SettingsButtonKind, on: SettingsButtonKind): ModuleSettingsLine =>
  eitherLine({ label, off, on, isOn: () => base.playSettings.signal()[key], onChange: (value) => updateSettings(base, { [key]: value }) });

const englishLine = (base: Base): ModuleSettingsLine =>
  showEnglishLine({ label: STR_ENGLISH, isOn: () => base.playSettings.signal().show_english, onChange: (value) => updateSettings(base, { show_english: value }) });

const playIt = drawn("play-sounds", STR_PLAY, SoundIcon);
const soundsLine = (base: Base): ModuleSettingsLine => switchLine(base, STR_SOUNDS, "play_sounds", customKind("mute", STR_ON_TAP), playIt);

const triesLine = (base: Base): ModuleSettingsLine =>
  limitedTriesLine({ label: STR_TRIES, tries: () => base.playSettings.signal().tries, onChange: (tries) => updateSettings(base, { tries }) });

function roundsLine(base: Base, label: string, button: string, max: number, unit: readonly [string, string]): ModuleSettingsLine {
  return numberLine({ label, button, max, unit, value: base.playSettings.get().rounds, onChange: (rounds) => updateSettings(base, { rounds }) });
}

const timeLine = (base: Base): ModuleSettingsLine =>
  moduleSettingsLineWithLabel(
    STR_TIME,
    TIMES.map(({ seconds, label }) =>
      createSettingsButton({
        kind: drawn(`time-${seconds}`, label, () => <NumberIcon>{String(seconds)}</NumberIcon>),
        active: () => base.playSettings.signal().time_limit === seconds,
        onClick: () => updateSettings(base, { time_limit: seconds }),
      }),
    ),
  );

const speedLine = (base: Base): ModuleSettingsLine =>
  moduleSettingsLineWithLabel(
    STR_SPEED,
    SPEEDS.map(({ speed, label, step }) =>
      createSettingsButton({
        kind: drawn(`speed-${label}`, label, () => <SpeedIcon speed={step} />),
        active: () => base.playSettings.signal().balloon_speed === speed,
        onClick: () => updateSettings(base, { balloon_speed: speed }),
      }),
    ),
  );

const trickyLine = (base: Base, label: string, easy: string, tricky: string): ModuleSettingsLine =>
  switchLine(base, label, "tricky", drawn("easier", STR_EASIER, () => <PairIcon>{easy}</PairIcon>), drawn("trickier", STR_TRICKIER, () => <PairIcon>{tricky}</PairIcon>));
const trickyStartLine = (base: Base, label: string): ModuleSettingsLine => trickyLine(base, label, "\u05e9\u05c1\u05b8 \u05d1\u05bc\u05b7", "\u05e9\u05c1\u05b8 \u05e9\u05c1\u05b6");

/** The starter words of the balloons have no recording. */
const recordingLines = (base: Base, label: string): readonly ModuleSettingsLine[] =>
  base.words.get().some(({ audio }) => audio !== null) ? [switchLine(base, label, "play_words", customKind("mute", STR_DO_NOT_PLAY), playIt)] : [];

const balloonRoundsLine = (base: Base): ModuleSettingsLine => roundsLine(base, STR_HOW_MANY_ROUNDS, STR_ROUNDS, MAX_ROUNDS, ["round", "rounds"]);

/** The lines of the open game. What a list of the teacher's decides is not asked again. */
function linesOf(base: Base): readonly ModuleSettingsLine[] {
  switch (base.mode) {
    case "BuildTheSound":
      return [
        ...(base.sounds.get().length === 0 ? [roundsLine(base, STR_HOW_MANY_SOUNDS, STR_RANDOM, MAX_SOUNDS, ["sound", "sounds"])] : []),
        triesLine(base),
        englishLine(base),
        soundsLine(base),
      ];
    case "SayItFast":
      return [
        timeLine(base),
        switchLine(base, STR_SKIP, "allow_skip", drawn("no-skip", STR_NO_SKIP, NoSkipIcon), drawn("skip", STR_WITH_SKIP, SkipIcon)),
        englishLine(base),
        switchLine(base, STR_SAID_SOUNDS, "play_sounds", customKind("mute", STR_DO_NOT_PLAY), playIt),
      ];
    case "WordBuilder": {
      const usesStarter = !base.words.get().some(({ parts }) => parts.length > 0);
      return [
        ...(!usesStarter ? [] : [roundsLine(base, STR_HOW_MANY_WORDS, STR_STARTER, BANK_SIZE, ["word", "words"])]),
        switchLine(base, STR_BLEND, "blend_slider", drawn("blend-button", STR_BUTTON, ButtonIcon), drawn("blend-slider", STR_SLIDER, SliderIcon)),
        // The starter words all have a recording.
        ...(usesStarter || base.words.get().some(({ audio }) => audio !== null) ? [switchLine(base, STR_WORDS, "play_words", customKind("mute", STR_ON_TAP), playIt)] : []),
        englishLine(base),
        soundsLine(base),
      ];
    }
    case "LetterBalloons":
      return [
        ...(base.sounds.get().length === 0 ? [balloonRoundsLine(base)] : []),
        speedLine(base),
        trickyLine(base, STR_TRICKY_LETTERS, "\u05d1\u05e9", "\u05d1\u05db"),
        englishLine(base),
        soundsLine(base),
      ];
    case "WordBalloons":
      return [
        ...(base.words.get().some(({ parts }) => parts.length > 0) ? [] : [balloonRoundsLine(base)]),
        speedLine(base),
        trickyStartLine(base, STR_TRICKY_WORDS),
        ...recordingLines(base, STR_POPPED_WORDS),
        englishLine(base),
        soundsLine(base),
      ];
    case "PictureBalloons":
      return [timeLine(base), speedLine(base), trickyStartLine(base, STR_TRICKY_PICTURES), ...recordingLines(base, STR_POPPED_WORDS), englishLine(base), soundsLine(base)];
    default:
      return [englishLine(base), soundsLine(base)];
  }
}

export function PlaySettings(props: { readonly base: Base }): JSX.Element {
  const lines = untrack(() => linesOf(props.base));
  return <Settings state={{ lines }} />;
}
