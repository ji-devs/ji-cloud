// The Say It player's view: the word, and under it what to do now. Then the score of the try, or what went wrong, and at the
// end the score of them all.
//
// Consumers: ../index.ts (the kind's View). Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import { VideoPlaybackReporter } from "../../../../../lib/iframe";
import { routedEffect, routedMemo, routedOnCleanup } from "../../../../../lib/routed";
import { isPlain, SayItBackground } from "../../common/background";
import { Stage } from "../../common/stage";
import { instructionsFor, textOr } from "../../common/texts";
import type { Base } from "../base";
import { begin, dispose, hearInstructions, wordNow, type Screen } from "../game/state";
import { EndScreen } from "./end-screen";
import { SayScreen } from "./say-screen";
import { ScoreScreen } from "./score-screen";
import { TroubleScreen } from "./trouble-screen";
import styles from "./view.module.css";

const isRecording = ({ kind }: Screen): boolean => kind === "starting" || kind === "recording";

export function SayItView(props: { readonly base: Base }): JSX.Element {
  const { game, playPhase, themeId } = untrack(() => props.base);
  const { content, screen, words, at } = game;
  // The JIG player stops its background music for a video, and the microphone would hear the music too.
  const music = new VideoPlaybackReporter();
  const hasSilence = routedMemo(() => isRecording(screen.signal()));
  routedEffect(
    () => hasSilence(),
    (isNeeded) => music.setPlaying(isNeeded),
  );
  let isBegun = false;
  routedEffect(
    () => playPhase.signal(),
    (phase) => {
      if (phase !== "Playing" || isBegun) return;
      isBegun = true;
      begin(game);
    },
  );
  routedOnCleanup(() => dispose(game));
  const scored = () => {
    const now = screen.signal();
    return now.kind === "scored" ? now : undefined;
  };
  const trouble = () => {
    const now = screen.signal();
    return now.kind === "trouble" ? now.trouble : undefined;
  };
  return (
    <span class={styles["contents"]} data-slot="main">
      <SayItBackground backgrounds={content.backgrounds} themeId={themeId} />
      <Show when={screen.signal().kind !== "end"} fallback={<EndScreen game={game} />}>
        <Show when={wordNow(game)?.item.id} keyed>
          {(id) => {
            const word = untrack(() => words.signal()).find(({ item }) => item.id === id);
            if (word === undefined) return null;
            const { item } = word;
            return (
              <Stage instructions={textOr(content.instructions, instructionsFor(content.unit, item.audio !== null))} place={`${at.signal() + 1} / ${words.signal().length}`} onHear={content.instructions.audio === null ? undefined : () => hearInstructions(game)} isPlain={isPlain(content.backgrounds, themeId)}>
                <Switch fallback={<SayScreen game={game} item={item} />}>
                  <Match when={scored()} keyed>
                    {(result) => <ScoreScreen game={game} item={item} result={result} />}
                  </Match>
                  <Match when={trouble()} keyed>
                    {(kind) => <TroubleScreen game={game} item={item} trouble={kind} />}
                  </Match>
                </Switch>
              </Stage>
            );
          }}
        </Show>
      </Show>
    </span>
  );
}
