// The settings of the puzzle: the directions, the word list, the timer, the switches and the crossword's own ones.
//
// Owns: elements/src/module/word-puzzles/edit/settings.ts. Consumers: ./settings.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Repeat, Show } from "solid-js";
import type { CheckAnswers, CrosswordInput, Directions, WordLanguage, WordListShows } from "../../../../../../contract/index";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { readingArrow } from "../../../common/arrows";
import { WpOption } from "../../../components/wp-option";
import styles from "./wp-settings.module.css";

const STR_DIRECTIONS = "Words can run";
const STR_SHOWS = "Word list shows";
const STR_TIMER = "Timer";
const STR_MINUTES = "Minutes";
const STR_HINTS = "Allow hints (flash the first letter)";
const STR_SOUND = "Play the word's sound when it's found";
const STR_SCORE = "Show score to student";
const STR_CROSSWORD_ONLY = "Crossword only";
const STR_INPUT = "Students type with";
const STR_CHECK = "Check answers";
const STR_SCORE_TITLE = "How the score works:";
const STR_SCORE_TEXT = " words found ÷ all words, minus 5% for each hint. Students can play again; their best score is kept.";
const STR_FEWER = "Fewer";
const STR_MORE = "More";

export type TimerKind = "off" | "up" | "down";

interface Option<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

const DIRECTIONS: readonly (Option<keyof Directions> & { readonly arrow: string })[] = [
  { value: "across", arrow: "→", label: "Across" },
  { value: "down", arrow: "↓", label: "Down" },
  { value: "diagonal", arrow: "↘", label: "Diagonal" },
  { value: "backwards", arrow: "←", label: "Backwards" },
];
const SHOWS: readonly Option<WordListShows>[] = [
  { value: "Words", label: "Words" },
  { value: "Pictures", label: "Pictures" },
  { value: "SoundOnly", label: "Sound only" },
];
const SHOWS_CLUES: Option<WordListShows> = { value: "Clues", label: "Clues" };
const TIMERS: readonly Option<TimerKind>[] = [
  { value: "off", label: "Off" },
  { value: "up", label: "Count up" },
  { value: "down", label: "Count down" },
];
const INPUTS: readonly Option<CrosswordInput>[] = [
  { value: "Keyboard", label: "Keyboard" },
  { value: "LetterTiles", label: "Letter tiles" },
];
const CHECKS: readonly Option<CheckAnswers>[] = [
  { value: "AsTheyType", label: "As they type" },
  { value: "AtTheEnd", label: "At the end" },
];
const MAX_MINUTES = 10;

/** The questions-per-play stepper of an Assess & Review JIG. */
export interface PerPlay {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly label: string;
  readonly help: string;
  readonly onChange: (value: number) => void;
}

export interface WpSettingsProps {
  /** The arrows point the way it is read. */
  readonly language: WordLanguage;
  readonly directions: Directions;
  readonly shows: WordListShows;
  readonly timer: TimerKind;
  readonly minutes: number;
  readonly hints: boolean;
  readonly sound: boolean;
  readonly score: boolean;
  readonly input: CrosswordInput;
  readonly check: CheckAnswers;
  /** Defined in an Assess & Review JIG, whose word list can also show clues. */
  readonly perPlay?: PerPlay | undefined;
  /** The instructions editor, at the top. */
  readonly instructions: JSX.Element;
  readonly onDirection: (direction: keyof Directions, isOn: boolean) => void;
  readonly onShows: (shows: WordListShows) => void;
  readonly onTimer: (timer: TimerKind) => void;
  readonly onMinutes: (minutes: number) => void;
  readonly onHints: (isOn: boolean) => void;
  readonly onSound: (isOn: boolean) => void;
  readonly onScore: (isOn: boolean) => void;
  readonly onInput: (input: CrosswordInput) => void;
  readonly onCheck: (check: CheckAnswers) => void;
  readonly host?: HostProps;
}

export function WpSettings(props: WpSettingsProps): JSX.Element {
  const root = hostAttrs("WpSettings", styles["host"], () => props.host);
  const [timerId, perPlayId] = [createUniqueId(), createUniqueId()];

  /** The last of across, down and diagonal cannot be turned off. */
  const isLocked = (direction: keyof Directions): boolean => {
    const { across, down, diagonal } = props.directions;
    return direction !== "backwards" && props.directions[direction] && [across, down, diagonal].filter(Boolean).length <= 1;
  };

  const segments = <Value extends string>(label: string, options: readonly Option<Value>[], value: () => Value, choose: (value: Value) => void): JSX.Element => (
    <div class={styles["group"]}>
      <span class={styles["label"]}>{label}</span>
      <div class={styles["seg"]} role="group" aria-label={label}>
        <For each={options}>
          {(option) => (
            <button type="button" form="" class={styles["button"]} aria-pressed={value() === option.value ? "true" : "false"} onClick={() => choose(option.value)}>
              {option.label}
            </button>
          )}
        </For>
      </div>
    </div>
  );

  const toggle = (label: string, isOn: () => boolean, change: (isOn: boolean) => void): JSX.Element => (
    <label class={styles["toggle"]}>
      {label}
      <input type="checkbox" form="" data-shadow class={styles["checkbox"]} checked={isOn()} onChange={(event) => change(event.currentTarget.checked)} />
    </label>
  );

  const stepper = (perPlay: () => PerPlay): JSX.Element => (
    <div class={styles["group"]}>
      <span class={styles["label"]} id={perPlayId}>
        {perPlay().label}
      </span>
      <div class={styles["stepper"]} role="group" aria-labelledby={perPlayId}>
        <button
          type="button"
          form=""
          class={styles["button"]}
          aria-label={STR_FEWER}
          disabled={perPlay().value - perPlay().step < perPlay().min}
          onClick={() => perPlay().onChange(perPlay().value - perPlay().step)}
        >
          {"−"}
        </button>
        <span class={styles["value"]} aria-live="polite">
          {perPlay().value}
        </span>
        <button
          type="button"
          form=""
          class={styles["button"]}
          aria-label={STR_MORE}
          disabled={perPlay().value + perPlay().step > perPlay().max}
          onClick={() => perPlay().onChange(perPlay().value + perPlay().step)}
        >
          {"+"}
        </button>
      </div>
      <span class={styles["help"]}>{perPlay().help}</span>
    </div>
  );

  return (
    <span {...root}>
      {props.instructions}
      <Show when={props.perPlay}>{stepper}</Show>
      <div class={styles["group"]}>
        <span class={styles["label"]}>{STR_DIRECTIONS}</span>
        <div class={styles["dirs"]}>
          <For each={DIRECTIONS}>
            {({ value, arrow, label }) => (
              <label class={[styles["dir"], { [styles["on"] ?? ""]: props.directions[value] }]}>
                <input
                  type="checkbox"
                  form=""
                  data-shadow
                  class={styles["checkbox"]}
                  checked={props.directions[value]}
                  disabled={isLocked(value)}
                  onChange={(event) => props.onDirection(value, event.currentTarget.checked)}
                />
                <span class={styles["arrow"]} aria-hidden="true">
                  {readingArrow(arrow, props.language)}
                </span>
                {label}
              </label>
            )}
          </For>
        </div>
      </div>
      {segments(STR_SHOWS, props.perPlay === undefined ? SHOWS : [...SHOWS, SHOWS_CLUES], () => props.shows, (shows) => props.onShows(shows))}
      <div class={styles["group"]}>
        <label class={styles["label"]} for={timerId}>
          {STR_TIMER}
        </label>
        <div class={styles["timer"]}>
          <select
            id={timerId}
            class={styles["select"]}
            form=""
            data-shadow
            onChange={(event) => {
              const chosen = TIMERS.find(({ value }) => value === event.currentTarget.value);
              if (chosen !== undefined) props.onTimer(chosen.value);
            }}
          >
            <For each={TIMERS}>
              {({ value, label }) => (
                <WpOption value={value} selected={value === props.timer}>
                  {label}
                </WpOption>
              )}
            </For>
          </select>
          <Show when={props.timer === "down"}>
            <select class={styles["select"]} form="" data-shadow aria-label={STR_MINUTES} onChange={(event) => props.onMinutes(Number(event.currentTarget.value))}>
              <Repeat count={MAX_MINUTES}>
                {(at) => (
                  <WpOption value={at + 1} selected={props.minutes === at + 1}>
                    {/* Two text nodes, as in settings.ts:326. */}
                    {at + 1} min
                  </WpOption>
                )}
              </Repeat>
            </select>
          </Show>
        </div>
      </div>
      <div class={styles["toggles"]}>
        {toggle(STR_HINTS, () => props.hints, (isOn) => props.onHints(isOn))}
        {toggle(STR_SOUND, () => props.sound, (isOn) => props.onSound(isOn))}
        {toggle(STR_SCORE, () => props.score, (isOn) => props.onScore(isOn))}
      </div>
      <div class={styles["cross"]}>
        <span class={styles["crossTitle"]}>{STR_CROSSWORD_ONLY}</span>
        {segments(STR_INPUT, INPUTS, () => props.input, (input) => props.onInput(input))}
        {segments(STR_CHECK, CHECKS, () => props.check, (check) => props.onCheck(check))}
      </div>
      <div class={styles["scoreNote"]}>
        <strong class={styles["strong"]}>{STR_SCORE_TITLE}</strong>
        {STR_SCORE_TEXT}
      </div>
    </span>
  );
}
