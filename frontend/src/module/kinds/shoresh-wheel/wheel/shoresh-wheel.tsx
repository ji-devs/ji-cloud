// The Shoresh wheel: the persons on the ring, the tenses on the star, and in the middle the verb they make of the root.
//
// Consumers: the games, ../edit/choose-illustration.tsx. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Tense } from "../../../../contract/index";
import { routedOnCleanup } from "../../../../lib/routed";
import { WheelDrawing } from "../../../groups/wheel/drawing/wheel-drawing";
import { TurnControls } from "../../../groups/wheel/stage/turn-controls";
import { ringIndexSignal, stop } from "../../../systems/wheel/turning";
import { BINYANIM, PERSONS, TENSES, type Segment, type Verb } from "../verbs/conjugate";
import { rootDots } from "../verbs/roots";
import styles from "./shoresh-wheel.module.css";
import { currentVerb, type VerbWheel } from "./state";

const STR_LABEL = "Shoresh wheel. The left and right arrow keys turn the persons, the up and down arrow keys turn the tenses.";
const STR_NEXT = "Next person";
const STR_PREVIOUS = "Previous person";
export const STR_SHORESH = "שֹׁרֶשׁ";

const BADGE = { width: 152, height: 88 };
/** Two words fit between the root and the binyan, with their vowels. */
const TWO_WORDS_MAX = 60;
const letterCount = (text: string): number => text.replace(/[^\u05d0-\u05ea]/g, "").length;

/** Smaller for a longer word, so that it stays on the star. */
function fontSize({ words }: Verb): number {
  const longest = Math.max(...words.map((word) => letterCount(word.map(({ text }) => text).join(""))));
  const size = longest <= 4 ? 112 : longest <= 5 ? 96 : longest <= 6 ? 84 : longest <= 8 ? 70 : 60;
  return words.length > 1 ? Math.min(size, TWO_WORDS_MAX) : size;
}

function PersonLabel(props: { readonly wheel: VerbWheel; readonly place: number }): JSX.Element {
  const { wheel, place } = untrack(() => ({ wheel: props.wheel, place: props.place }));
  const person = PERSONS[place];
  const isSelected = (): boolean => ringIndexSignal(wheel.turning) === place;
  return (
    <g>
      <Show when={wheel.showEnglish}>
        <title>{person?.english}</title>
      </Show>
      <rect class={styles["plate"]} data-selected={isSelected() ? "true" : "false"} x="-62" y="-32" width="124" height="64" rx="18" />
      <text class={styles["person"]} data-selected={isSelected() ? "true" : "false"} data-long={letterCount(person?.pronoun ?? "") > 4 ? "true" : "false"} y="2">
        {person?.pronoun}
      </text>
    </g>
  );
}

function TenseLabel(props: { readonly wheel: VerbWheel; readonly tense: Tense }): JSX.Element {
  const { showEnglish, name } = untrack(() => ({ showEnglish: props.wheel.showEnglish, name: TENSES[props.tense] }));
  const words = name.hebrew.split(" ");
  return (
    <g>
      <Show when={showEnglish}>
        <title>{name.english}</title>
      </Show>
      <For each={words}>
        {(word, line) => (
          <text class={styles["tense"]} data-lines={String(words.length)} y={words.length === 1 ? 0 : line() * 36 - 18}>
            {word}
          </text>
        )}
      </For>
    </g>
  );
}

function Word(props: { readonly word: readonly Segment[]; readonly y: number; readonly size: number }): JSX.Element {
  return (
    <text class={styles["verb"]} x="500" y={props.y} font-size={String(props.size)}>
      <For each={props.word}>{(segment) => <tspan data-role={segment.role}>{segment.text}</tspan>}</For>
    </text>
  );
}

export interface ShoreshWheelProps {
  /** Read once. */
  readonly wheel: VerbWheel;
  /** Whether the student can turn it now. */
  readonly isLive: () => boolean;
}

export function ShoreshWheel(props: ShoreshWheelProps): JSX.Element {
  const wheel = untrack(() => props.wheel);
  routedOnCleanup(() => stop(wheel.turning));
  const verb = (): Verb => currentVerb(wheel);
  const lineY = (line: number): number => (verb().words.length === 1 ? 500 : 500 + (line === 0 ? -0.55 : 0.55) * fontSize(verb()));
  return (
    <WheelDrawing
      turning={wheel.turning}
      label={STR_LABEL}
      ringLabel={(place) => <PersonLabel wheel={wheel} place={place} />}
      tipLabel={(tip) => <TenseLabel wheel={wheel} tense={wheel.tenses[tip] ?? "Past"} />}
      badge={BADGE}
      hubRadius={128}
      isStarOff={false}
      down={-1}
      isLive={() => props.isLive()}
      onHub={() => undefined}
    >
      <text class={styles["root"]} x="500" y="404">
        {`${STR_SHORESH} ${rootDots(wheel.source.signal().root)}`}
      </text>
      <Show when={verb().words.length > 0} fallback={<text class={styles["none"]} x="500" y="500">—</text>}>
        <For each={verb().words}>{(word, line) => <Word word={word} y={lineY(line())} size={fontSize(verb())} />}</For>
      </Show>
      <text class={styles["binyan"]} x="500" y="598">
        {BINYANIM[wheel.source.signal().binyan].hebrew}
      </text>
    </WheelDrawing>
  );
}

export function ShoreshControls(props: ShoreshWheelProps & { readonly onSpin?: () => void }): JSX.Element {
  const { wheel, onSpin } = untrack(() => ({ wheel: props.wheel, onSpin: props.onSpin }));
  return <TurnControls turning={wheel.turning} isLive={() => props.isLive()} next={STR_NEXT} previous={STR_PREVIOUS} onSpin={onSpin} />;
}
