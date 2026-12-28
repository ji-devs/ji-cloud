// A find, close by: its name, and the teacher's recording or text. In 3D the student can turn it around beside the card.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { DIG_SITE_POINTS_EACH } from "../../../../../lib/module-body/dig-site";
import { routedEffect } from "../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../ui/direction";
import { ArtifactPicture } from "../../common/artifact-picture";
import { collect, listen, type Find, type Game } from "../game/state";
import styles from "./view.module.css";

const STR_LISTEN = "Listen to find out about this piece.";
const STR_FAILED = "The recording didn’t play, so you can read about this piece instead.";
const STR_FAILED_ALONE = "The recording didn’t play.";
const STR_SILENT = "Can’t hear the recording? You can read about this piece here.";
const STR_AGAIN = "Hear it again";
const STR_COLLECT_POINTS = `Collect ${DIG_SITE_POINTS_EACH} points`;
const STR_COLLECT = "Collect";
const STR_TURN = "Drag to turn it around";

/** What an arrow key turns it by, as a drag of so many px. */
const KEY_TURNS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };

export interface InfoCardProps {
  /** Read once: another find is another card. */
  readonly game: Game;
  readonly find: Find;
}

export function InfoCard(props: InfoCardProps): JSX.Element {
  const { game, find } = untrack(() => ({ game: props.game, find: props.find }));
  const { name, info, audio } = find.artifact;
  const { voice, mustListen, trouble, isPaused, settings } = game;
  const hasFailed = (): boolean => trouble.signal() === "failed";
  const showsText = (): boolean => info.trim() !== "" && (settings.show_text || audio === null || trouble.signal() !== null);
  let dialog: HTMLElement | undefined;
  let collectButton: HTMLButtonElement | undefined;
  let story: HTMLElement | undefined;
  let dragged: { x: number; y: number } | undefined;

  routedEffect(
    () => mustListen.signal(),
    (must) => {
      (must ? dialog : collectButton)?.focus({ preventScroll: true });
    },
  );
  const letGo = (): void => {
    dragged = undefined;
    game.scene.get()?.hold(false);
  };
  return (
    <div
      class={styles["closeUp"]}
      role="dialog"
      aria-modal="true"
      aria-label={name}
      tabindex="-1"
      ref={(element) => { dialog = element; }}
      onKeyDown={(event) => {
        const by = KEY_TURNS[event.key];
        // In a long text they scroll it.
        if (by === undefined || event.target === story) return;
        event.preventDefault();
        game.scene.get()?.turn(...by);
      }}
    >
      <Show when={game.scene.signal() !== null}>
        <div
          class={styles["turning"]}
          onPointerDown={(event) => {
            dragged = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
            game.scene.get()?.hold(true);
          }}
          onPointerMove={({ clientX: x, clientY: y }) => {
            if (dragged === undefined) return;
            game.scene.get()?.turn(x - dragged.x, y - dragged.y);
            dragged = { x, y };
          }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
        >
          <p>{STR_TURN}</p>
        </div>
      </Show>
      <article class={[styles["card"], styles["info"]]} data-testid="digSite.card">
        <Show when={game.scene.signal() === null}>
          <ArtifactPicture artifact={find.artifact} class={styles["cardPicture"]} />
        </Show>
        <div class={styles["words"]}>
          <h2 dir={DIR_AUTO}>{name}</h2>
          <Show when={hasFailed()}>
            <p class={styles["aside"]} role="status">
              {showsText() ? STR_FAILED : STR_FAILED_ALONE}
            </p>
          </Show>
          <Show when={trouble.signal() === "silent" && showsText() && !settings.show_text}>
            <p class={styles["aside"]} role="status">
              {STR_SILENT}
            </p>
          </Show>
          <Show when={showsText()} fallback={<Show when={!hasFailed()}><p>{STR_LISTEN}</p></Show>}>
            <p class={styles["story"]} dir={DIR_AUTO} tabindex="0" ref={(element) => { story = element; }}>
              {info}
            </p>
          </Show>
          <Show when={audio !== null && !hasFailed()}>
            <div class={styles["progress"]} data-known={typeof voice.playing.signal()?.seconds === "number" ? "true" : "false"} data-paused={isPaused.signal() ? "true" : "false"} aria-hidden="true">
              <Show when={voice.playing.signal()} keyed>
                {({ seconds }) => <span style={seconds === null ? undefined : { "animation-duration": `${seconds}s` }} />}
              </Show>
            </div>
          </Show>
          <div class={styles["actions"]}>
            <Show when={audio !== null && !hasFailed()}>
              <button type="button" class={styles["second"]} aria-disabled={voice.playing.signal() === null ? "false" : "true"} ref={onCapture("click", () => { if (voice.playing.get() === null) listen(game, find); })}>
                {STR_AGAIN}
              </button>
            </Show>
            <button
              type="button"
              class={styles["main"]}
              aria-disabled={mustListen.signal() ? "true" : "false"}
              data-testid="digSite.collect"
              ref={[(element) => { collectButton = element; }, onCapture("click", () => collect(game))]}
            >
              {game.isFirstRound.get() ? STR_COLLECT_POINTS : STR_COLLECT}
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
