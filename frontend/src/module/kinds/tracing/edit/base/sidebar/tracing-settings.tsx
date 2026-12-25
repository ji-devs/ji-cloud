// The play settings of a tracing activity: the passing score, how strict, the attempts, strokes out of order, four switches, and
// how the score works.
//
// Owns: elements/src/module/tracing/edit/settings.ts. Consumers: settings.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { hostAttrs } from "../../../../../../ui/host";
import type { TracingPlaySettings } from "../../../body";
import styles from "./tracing-settings.module.css";

const STR_PASSING = "Passing score";
const STR_STRICTNESS = "How strict";
const STR_GENTLE = "Gentle";
const STR_MEDIUM = "Medium";
const STR_STRICT = "Strict";
const STR_ATTEMPTS = "Attempts";
const STR_UNLIMITED = "Unlimited";
const STR_OUT_OF_ORDER = "If a stroke is out of order";
const STR_STOP = "Stop and show where to start";
const STR_CONTINUE = "Let them go on, lose points";
const STR_SHOW_START = "Show where to start";
const STR_SHOW_SCORE = "Show score to student";
const STR_PICK_COLOR = "Student picks pencil color";
const STR_UNLOCK = "Unlock fun cursors after a passing try";
const STR_NOTE_TITLE = "How the score works";
const STR_NOTE =
  "The score is how much of the line stayed inside the lines, times how many strokes were drawn in the right order and direction. A try is scored once every stroke is finished, and the best try is kept.";

interface Choice<Value> {
  readonly value: Value;
  readonly label: string;
}

const STRICTNESSES: readonly Choice<TracingPlaySettings["strictness"]>[] = [
  { value: "Gentle", label: STR_GENTLE },
  { value: "Medium", label: STR_MEDIUM },
  { value: "Strict", label: STR_STRICT },
];
const ATTEMPTS: readonly Choice<TracingPlaySettings["attempts"]>[] = [
  { value: "Unlimited", label: STR_UNLIMITED },
  { value: { Limited: 1 }, label: "1" },
  { value: { Limited: 3 }, label: "3" },
];
const OUT_OF_ORDERS: readonly Choice<TracingPlaySettings["out_of_order"]>[] = [
  { value: "StopAndShowStart", label: STR_STOP },
  { value: "ContinueLosePoints", label: STR_CONTINUE },
];
const TOGGLES = [
  { key: "show_start", label: STR_SHOW_START },
  { key: "show_score", label: STR_SHOW_SCORE },
  { key: "student_picks_color", label: STR_PICK_COLOR },
  { key: "unlock_cursors", label: STR_UNLOCK },
] as const;

type Attempts = TracingPlaySettings["attempts"];

function isSameAttempts(a: Attempts, b: Attempts): boolean {
  return a === "Unlimited" || b === "Unlimited" ? a === b : a.Limited === b.Limited;
}

/** With the limit that is set, also when it is another one. */
function attemptChoices(attempts: Attempts): readonly Choice<Attempts>[] {
  if (attempts === "Unlimited" || ATTEMPTS.some(({ value }) => isSameAttempts(value, attempts))) return ATTEMPTS;
  return [...ATTEMPTS, { value: attempts, label: String(attempts.Limited) }];
}

export interface TracingSettingsProps {
  readonly settings: TracingPlaySettings;
  /** Each time the slider moves, and with `isCommit` when it is let go. */
  readonly onPassingScore: (score: number, isCommit: boolean) => void;
  readonly onChange: (change: Partial<TracingPlaySettings>) => void;
  /** More controls, below. */
  readonly children?: JSX.Element;
}

export function TracingSettings(props: TracingSettingsProps): JSX.Element {
  const root = hostAttrs("TracingSettings", styles["host"], () => undefined);
  const outOfOrderName = createUniqueId();
  return (
    <span {...root}>
      <label class={styles["passing"]}>
        <span class={styles["passingRow"]}>
          <span>{STR_PASSING}</span>
          <span>{props.settings.passing_score}%</span>
        </span>
        <input
          data-shadow
          class={styles["slider"]}
          type="range"
          form=""
          min="0"
          max="100"
          step="5"
          value={String(props.settings.passing_score)}
          onInput={(event) => props.onPassingScore(Number(event.currentTarget.value), false)}
          onChange={(event) => props.onPassingScore(Number(event.currentTarget.value), true)}
        />
      </label>
      <Segments
        legend={STR_STRICTNESS}
        choices={STRICTNESSES}
        isOn={(value) => value === props.settings.strictness}
        onPick={(strictness) => props.onChange({ strictness })}
      />
      <Segments legend={STR_ATTEMPTS} choices={attemptChoices(props.settings.attempts)} isOn={(value) => isSameAttempts(value, props.settings.attempts)} onPick={(attempts) => props.onChange({ attempts })} />
      <fieldset class={styles["group"]}>
        <legend class={styles["legend"]}>{STR_OUT_OF_ORDER}</legend>
        <For each={OUT_OF_ORDERS}>
          {({ value, label }) => (
            <label class={styles["option"]}>
              <input
                data-shadow
                class={styles["optionInput"]}
                type="radio"
                name={outOfOrderName}
                form=""
                checked={value === props.settings.out_of_order}
                onChange={() => props.onChange({ out_of_order: value })}
              />
              {label}
            </label>
          )}
        </For>
      </fieldset>
      <fieldset class={styles["group"]}>
        <For each={TOGGLES}>
          {({ key, label }) => (
            <label class={styles["toggle"]}>
              <span>{label}</span>
              <input
                data-shadow
                class={styles["toggleInput"]}
                type="checkbox"
                role="switch"
                form=""
                checked={props.settings[key]}
                onChange={(event) => props.onChange({ [key]: event.currentTarget.checked })}
              />
            </label>
          )}
        </For>
      </fieldset>
      <div class={styles["note"]}>
        <strong class={styles["noteTitle"]}>{STR_NOTE_TITLE}</strong>
        {STR_NOTE}
      </div>
      {props.children}
    </span>
  );
}

interface SegmentsProps<Value> {
  readonly legend: string;
  readonly choices: readonly Choice<Value>[];
  readonly isOn: (value: Value) => boolean;
  readonly onPick: (value: Value) => void;
}

function Segments<Value>(props: SegmentsProps<Value>): JSX.Element {
  const name = createUniqueId();
  return (
    <fieldset class={styles["group"]}>
      <legend class={styles["legend"]}>{props.legend}</legend>
      <div class={styles["segmented"]}>
        <For each={props.choices}>
          {({ value, label }) => (
            <label class={[styles["segment"], props.isOn(value) && styles["on"]]}>
              <input data-shadow class={styles["segmentInput"]} type="radio" name={name} form="" checked={props.isOn(value)} onChange={() => props.onPick(value)} />
              <span>{label}</span>
            </label>
          )}
        </For>
      </div>
    </fieldset>
  );
}
