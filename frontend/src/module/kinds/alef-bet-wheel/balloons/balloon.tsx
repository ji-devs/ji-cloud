// One balloon with its letter, word or picture. Popped, it bursts.
//
// Consumers: ./balloons.tsx. Cases: balloons.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { WordPicture } from "../common/word-picture";
import styles from "./balloon.module.css";
import { BELOW, tap, type Balloon, type Balloons } from "./state";

const COLORS = ["#ff4d6d", "#3a86ff", "#4cd964", "#c04cfd", "#ff8a3d", "#ff5ca8", "#2ec4b6", "#7b5cff", "#00b4d8"] as const;
/** From here on a word gets smaller to stay on its balloon. */
const FULL_SIZE_LETTERS = 6;
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/** Letters without their vowels. */
const lettersIn = (text: string): number => text.normalize("NFKD").replace(/[^\u05d0-\u05ea]/gu, "").length;

export function BalloonView(props: { readonly game: Balloons; readonly balloon: Balloon }): JSX.Element {
  const { game, balloon } = untrack(() => ({ game: props.game, balloon: props.balloon }));
  const { id, item, x, y, state, shakes } = balloon;
  const color = COLORS[id % COLORS.length] ?? COLORS[0];
  const shake = (): string => (shakes.signal() === 0 ? "none" : shakes.signal() % 2 === 0 ? "even" : "odd");
  const face = (): JSX.Element => {
    if (game.mode === "LetterBalloons") return <span class={styles["letter"]}>{item.text}</span>;
    if (game.mode === "PictureBalloons" && item.picture !== null) {
      return (
        <span class={styles["picture"]}>
          <WordPicture picture={item.picture} />
        </span>
      );
    }
    return (
      <span class={styles["word"]} style={{ "--fit": String(Math.min(1, FULL_SIZE_LETTERS / Math.max(1, lettersIn(item.text)))) }}>
        {item.text}
      </span>
    );
  };
  return (
    <Show when={state.signal() !== "Gone"}>
      <div class={styles["place"]} style={{ transform: `translate(calc(${x} * var(--u)), calc(${y.signal().toFixed(1)} * var(--u)))`, visibility: y.signal() > BELOW ? "hidden" : "visible" }}>
        <Show when={state.signal() === "Up"} fallback={<Burst color={color} />}>
          <button
            type="button"
            class={styles["balloon"]}
            data-shake={shake()}
            aria-label={game.mode === "PictureBalloons" ? item.meaning || item.text : item.text}
            lang={game.mode === "PictureBalloons" && item.meaning !== "" ? "en" : "he"}
            onPointerDown={() => tap(game, balloon)}
            onClick={(event) => {
              // A key; a pointer has popped it already.
              if (event.detail === 0) tap(game, balloon);
            }}
          >
            <svg class={styles["drawing"]} viewBox="0 0 60 90" aria-hidden="true">
              <ellipse cx="30" cy="32" rx="26" ry="30" fill={color} />
              <ellipse cx="30" cy="32" rx="26" ry="30" fill="url(#abw-balloon-shade)" />
              <ellipse cx="30" cy="32" rx="26" ry="30" fill="url(#abw-balloon-light)" />
              <ellipse cx="18" cy="17" rx="3.2" ry="6" fill="#fff" opacity="0.85" transform="rotate(-25 18 17)" />
              <path d="M26 61h8l-4 6z" fill={color} />
              <path d="M30 67c-4 8 4 13 0 23" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="1.5" />
            </svg>
            <span class={styles["face"]}>{face()}</span>
          </button>
        </Show>
      </div>
    </Show>
  );
}

function Burst(props: { readonly color: string }): JSX.Element {
  return (
    <svg class={styles["burst"]} viewBox="0 0 110 110" aria-hidden="true">
      <For each={RAYS}>{(angle) => <path d="M55 8v20" stroke={props.color} stroke-width="7" stroke-linecap="round" transform={`rotate(${angle} 55 55)`} />}</For>
    </svg>
  );
}

/** The light and shade that every balloon uses. Once on the page. */
export function BalloonLight(): JSX.Element {
  return (
    <svg class={styles["light"]} aria-hidden="true">
      <defs>
        <radialGradient id="abw-balloon-light" cx="0.34" cy="0.28" r="0.42">
          <stop offset="0" stop-color="#fff" stop-opacity="0.8" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="abw-balloon-shade" cx="0.4" cy="0.34" r="0.72">
          <stop offset="0.5" stop-color="#1a0b3a" stop-opacity="0" />
          <stop offset="1" stop-color="#1a0b3a" stop-opacity="0.38" />
        </radialGradient>
      </defs>
    </svg>
  );
}
