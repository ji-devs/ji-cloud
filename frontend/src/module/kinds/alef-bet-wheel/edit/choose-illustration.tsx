// The drawing of a game on the choose screen, shown while its image is missing on the media host.
//
// Consumers: ./state.ts (ChooseModeFallback). Cases: editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../lib/module-body/alef-bet-wheel";
import { createTurning } from "../../../systems/wheel/turning";
import { Picture, type PictureName } from "../common/pictures";
import { Wheel } from "../../../groups/wheel/alef-bet/wheel";
import styles from "./choose-illustration.module.css";

function Tile(props: { readonly x: number; readonly color: string; readonly children: string }): JSX.Element {
  return (
    <>
      <rect x={props.x} y="6" width="60" height="64" rx="15" fill="#fff" stroke={props.color} stroke-width="5" />
      <text x={props.x + 30} y="48" class={styles["letter"]} text-anchor="middle">
        {props.children}
      </text>
    </>
  );
}

function Balloon(props: { readonly x: number; readonly color: string; readonly children: JSX.Element }): JSX.Element {
  return (
    <g transform={`translate(${props.x} 0)`}>
      <ellipse cx="32" cy="32" rx="28" ry="31" fill={props.color} />
      <path d="M27 62h10l-5 7z" fill={props.color} />
      <ellipse cx="19" cy="17" rx="3.5" ry="7" fill="#fff" opacity="0.85" transform="rotate(-25 19 17)" />
      {props.children}
    </g>
  );
}

function BalloonText(props: { readonly isWord: boolean; readonly children: string }): JSX.Element {
  return (
    <>
      {props.isWord ? <rect x="7" y="20" width="50" height="29" rx="9" fill="#fff" /> : null}
      <text x="32" y={props.isWord ? 41 : 46} class={styles[props.isWord ? "word" : "onBalloon"]} text-anchor="middle">
        {props.children}
      </text>
    </>
  );
}

function BalloonPicture(props: { readonly name: PictureName }): JSX.Element {
  return (
    <>
      <circle cx="32" cy="33" r="20" fill="#fff" />
      <svg x="18" y="19" width="28" height="28" viewBox="0 0 64 64">
        <Picture name={props.name} />
      </svg>
    </>
  );
}

/** What the student does in each game, over a corner of the wheel. */
const BADGES: Readonly<Record<string, () => JSX.Element>> = {
  "build-the-sound": () => (
    <>
      <Tile x={68} color="#1e9e57">{"\u05d1\u05bc\u05b8"}</Tile>
      <circle cx="124" cy="12" r="15" fill="#1e9e57" transform="translate(-6 6)" />
      <path d="M111 18l5 5 9-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
    </>
  ),
  "say-it-fast": () => (
    <>
      <circle cx="98" cy="38" r="33" fill="#fff" stroke="#e4d6ff" stroke-width="7" />
      <path d="M98 5a33 33 0 1 1-33 33" fill="none" stroke="#2ec4b6" stroke-width="7" stroke-linecap="round" />
      <path d="M86 26h24a5 5 0 0 1 5 5v11a5 5 0 0 1-5 5H99l-8 7v-7h-5a5 5 0 0 1-5-5V31a5 5 0 0 1 5-5z" fill="#0b7a70" />
    </>
  ),
  "word-builder": () => (
    <>
      <Tile x={68} color="#1e9e57">{"\u05d3\u05bc\u05b8"}</Tile>
      <Tile x={3} color="#5b2bc2">{"\u05d2"}</Tile>
    </>
  ),
  "letter-balloons": () => (
    <>
      <Balloon x={4} color="#3a86ff"><BalloonText isWord={false}>{"\u05d1"}</BalloonText></Balloon>
      <Balloon x={68} color="#ff4d6d"><BalloonText isWord={false}>{"\u05d0"}</BalloonText></Balloon>
    </>
  ),
  "word-balloons": () => (
    <>
      <Balloon x={4} color="#7b5cff"><BalloonText isWord>{"\u05d3\u05bc\u05b8\u05d2"}</BalloonText></Balloon>
      <Balloon x={68} color="#ff8a3d"><BalloonText isWord>{"\u05d1\u05bc\u05b7\u05ea"}</BalloonText></Balloon>
    </>
  ),
  "picture-balloons": () => (
    <>
      <Balloon x={4} color="#2ec4b6"><BalloonPicture name="sun" /></Balloon>
      <Balloon x={68} color="#c04cfd"><BalloonPicture name="fish" /></Balloon>
    </>
  ),
};

export function ChooseIllustration(props: { readonly mode: string }): JSX.Element {
  const Badge = untrack(() => BADGES[props.mode]);
  const nothing = (): void => undefined;
  const turning = createTurning({ ringSize: WHEEL_LETTERS.length, starSize: WHEEL_VOWELS.length, onSettled: nothing });
  return (
    <span class={styles["picture"]} inert aria-hidden="true">
      <Wheel turning={turning} letters={WHEEL_LETTERS} vowels={WHEEL_VOWELS} sound={{ letter: "Alef", vowel: "Kamatz" }} showEnglish={false} letterOnly={false} isLive={() => false} onHub={nothing} />
      {Badge === undefined ? null : (
        <svg class={styles["badge"]} viewBox="0 0 132 76">
          <Badge />
        </svg>
      )}
    </span>
  );
}
