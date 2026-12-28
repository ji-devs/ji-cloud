// The stage of the editor: the chosen word as students see it, or in the settings step what they see after a try. The
// preview step plays the activity itself.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import type { Backgrounds, SayItItem } from "../../../../../../contract/index";
import { SAY_IT_MAX_SCORE } from "../../../../../../lib/module-body/say-it";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { isPlain, SayItBackground } from "../../../common/background";
import { Card, RoundButton, RoundButtons, Score, Stage, Word } from "../../../common/stage";
import { instructionsFor, notYetFor, STR_HEAR_NOTE, STR_HEAR, STR_ONE, STR_PASSED, STR_SAY, textOr } from "../../../common/texts";
import { unfinished, type Base } from "../state";
import styles from "./main.module.css";

const STR_IF_PASSED = "After a try that passes";
const STR_IF_NOT_YET = "After one that doesn't yet";
const STR_ANY = "After each try";

/** A score between two others, for the examples. */
const NOT_YET_PART = 0.65;

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const { items, selected, unit, assists, themeId } = base;
  const at = (): number => Math.max(0, items.signal().findIndex(({ id }) => id === selected.signal()));
  const item = (): SayItItem | undefined => items.signal()[at()];
  const hasRecording = (): boolean => (item()?.audio ?? null) !== null;
  const shown = (): Pick<SayItItem, "text" | "transliteration"> => {
    const now = item();
    return now === undefined || now.text.trim() === "" ? { text: "…", transliteration: now?.transliteration ?? "" } : now;
  };
  return (
    <Show when={base.step.signal() !== "Four"}>
      <div class={styles["main"]}>
        <div class={styles["picture"]} inert>
          <Stage instructions={textOr(assists.instructions.signal(), instructionsFor(unit.signal(), hasRecording()))} place={`${at() + 1} / ${items.signal().length}`} onHear={assists.instructions.signal().audio === null ? undefined : () => undefined} isPlain={isPlain(backgroundsOf(base), themeId.signal())}>
            <Switch>
              <Match when={base.step.signal() === "Three"}>
                <Results base={base} hasRecording={hasRecording()} />
              </Match>
              <Match when={true}>
                <Card>
                  <Word item={shown()} />
                </Card>
                <RoundButtons>
                  <Show when={hasRecording()}>
                    <RoundButton color="blue" icon="speaker" label={STR_HEAR} note={STR_HEAR_NOTE} />
                  </Show>
                  <RoundButton color="red" icon="mic" label={STR_SAY} />
                </RoundButtons>
              </Match>
            </Switch>
          </Stage>
        </div>
        <p class={styles["unfinished"]} role="status" data-testid="sayIt.unfinished">
          <Show when={base.isRefused.signal() && unfinished(base).left > 0}>{refusal(unfinished(base), STR_ONE[unit.signal()])}</Show>
        </p>
      </div>
    </Show>
  );
}

const refusal = ({ left, all }: ReturnType<typeof unfinished>, one: string): string => (all === 1 ? `Type a ${one} first.` : `Finish your ${one}s first: ${left} of ${all} still ${left === 1 ? "needs" : "need"} to be typed.`);

function Results(props: MainProps & { readonly hasRecording: boolean }): JSX.Element {
  const { playSettings, assists } = untrack(() => props.base);
  const mark = (): number | null => playSettings.signal().pass_mark;
  return (
    <div class={styles["results"]}>
      <Result note={mark() === null ? STR_ANY : STR_IF_PASSED} score={Math.round(((mark() ?? 64) + SAY_IT_MAX_SCORE) / 2)} isPassed text={textOr(assists.passed.signal(), STR_PASSED)} />
      <Show when={mark()}>{(least) => <Result note={STR_IF_NOT_YET} score={Math.round(least() * NOT_YET_PART)} isPassed={false} text={textOr(assists.not_yet.signal(), notYetFor(props.hasRecording))} />}</Show>
    </div>
  );
}

function Result(props: { readonly note: string; readonly score: number; readonly isPassed: boolean; readonly text: string }): JSX.Element {
  return (
    <section class={styles["result"]}>
      <p class={styles["resultNote"]}>{props.note}</p>
      <Score score={props.score} isPassed={props.isPassed} />
      <p class={styles["resultText"]} dir={DIR_AUTO}>
        {props.text}
      </p>
    </section>
  );
}

/** Reactive. */
const backgroundsOf = ({ backgrounds }: Base): Backgrounds => ({ layer_1: backgrounds.layer1.signal(), layer_2: backgrounds.layer2.signal() });

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  return <SayItBackground backgrounds={backgroundsOf(base)} themeId={base.themeId.signal()} />;
}
