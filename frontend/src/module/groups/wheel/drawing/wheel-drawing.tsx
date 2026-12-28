// The drawing of a wheel: colored parts on a ring, a Magen David with a label at each tip, and the middle.
//
// Owns: the look, the pointer and the arrow keys. What the labels and the middle say is the wheel's own. The upright pointer
// at the top reads both the ring and the star.
// Consumers: ../alef-bet/wheel.tsx, module/kinds/shoresh-wheel. Cases: module/systems/wheel/turning.test.ts, the tests of the games.
import type { JSX } from "@solidjs/web";
import { For, untrack, useContext } from "solid-js";
import { routedOnCleanup } from "../../../../lib/routed";
import { pointerDown, pointerMove, pointerUp, ringStep, starIndexSignal, turnBy, type PointerPlace, type Turning, type Zone } from "../../../systems/wheel/turning";
import { StageKeysContext } from "../stage/stage-keys";
import styles from "./wheel-drawing.module.css";

const COLORS = ["#ff4d6d", "#ff8a3d", "#ffc233", "#4cd964", "#2ec4b6", "#3a86ff", "#7b5cff", "#c04cfd", "#ff5ca8", "#00b4d8"];

// The drawing's own units: the middle is at 500, 500.
const VIEW = { x: -20, y: -60, width: 1040, height: 1100 };
const CENTER = 500;
const RING_OUTER = 488;
const RING_INNER = 364;
const LABEL_RADIUS = 426;
const TIP_RADIUS = 342;
const HEXAGON_RADIUS = TIP_RADIUS / Math.sqrt(3);
const TIP_LABEL_RADIUS = 228;
/** The middle of the badge that lies under the pointer. */
const BADGE_Y = 74;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** `degrees` clockwise from the top. */
function at(radius: number, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180;
  return { x: Number((CENTER + radius * Math.sin(angle)).toFixed(1)), y: Number((CENTER - radius * Math.cos(angle)).toFixed(1)) };
}

const pointList = (points: readonly Point[]): string => points.map(({ x, y }) => `${x},${y}`).join(" ");
const circlePath = (radius: number): string => `M${CENTER - radius} ${CENTER}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`;

const RING_PATH = `${circlePath(RING_OUTER)} ${circlePath(RING_INNER)}`;
const TIPS = [0, 60, 120, 180, 240, 300];
const tipPoints = (angle: number): string => pointList([at(TIP_RADIUS, angle), at(HEXAGON_RADIUS, angle - 30), at(HEXAGON_RADIUS, angle + 30)]);
const TRIANGLES = [0, 180].map((turn) => pointList([0, 120, 240].map((angle) => at(TIP_RADIUS, angle + turn))));
const HEXAGON = pointList(TIPS.map((angle) => at(HEXAGON_RADIUS, angle + 30)));

/** A part of the ring around its middle at `angle`. */
function segmentPath(angle: number, size: number): string {
  const [from, to] = [angle - size / 2, angle + size / 2];
  const [a, b, c, d] = [at(RING_OUTER, from), at(RING_OUTER, to), at(RING_INNER, to), at(RING_INNER, from)];
  return `M${a.x} ${a.y}A${RING_OUTER} ${RING_OUTER} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${RING_INNER} ${RING_INNER} 0 0 0 ${d.x} ${d.y}Z`;
}

/** No two neighbors have the same color, also where the ring closes. */
function colorOf(index: number, count: number): string | undefined {
  const closesOnItself = index === count - 1 && index % COLORS.length === 0;
  return COLORS[closesOnItself ? COLORS.length / 2 : index % COLORS.length];
}

const isVertical = (key: string): boolean => key === "ArrowUp" || key === "ArrowDown";

const placesOf = (size: number): readonly number[] => Array.from({ length: size }, (_, place) => place);

/** Gradients and shadows of the drawing. */
function Paints(): JSX.Element {
  return (
    <defs>
      <linearGradient id="wheel-rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" />
        <stop offset="0.55" stop-color="#f1ecfb" />
        <stop offset="1" stop-color="#cfc2ee" />
      </linearGradient>
      <linearGradient id="wheel-gloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.34" />
        <stop offset="0.4" stop-color="#fff" stop-opacity="0.06" />
        <stop offset="1" stop-color="#1a0b3a" stop-opacity="0.12" />
      </linearGradient>
      <radialGradient id="wheel-shade" cx="500" cy="500" r="488" gradientUnits="userSpaceOnUse">
        <stop offset="0.74" stop-color="#1a0b3a" stop-opacity="0.22" />
        <stop offset="0.8" stop-color="#1a0b3a" stop-opacity="0" />
        <stop offset="0.95" stop-color="#1a0b3a" stop-opacity="0" />
        <stop offset="1" stop-color="#1a0b3a" stop-opacity="0.25" />
      </radialGradient>
      <linearGradient id="wheel-candy" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.42" />
        <stop offset="0.35" stop-color="#fff" stop-opacity="0.08" />
        <stop offset="0.65" stop-color="#fff" stop-opacity="0" />
        <stop offset="1" stop-color="#fff" stop-opacity="0.18" />
      </linearGradient>
      <radialGradient id="wheel-well" cx="0.5" cy="0.45" r="0.55">
        <stop offset="0" stop-color="#fff" />
        <stop offset="0.7" stop-color="#fff4fb" />
        <stop offset="1" stop-color="#ffe3f2" />
      </radialGradient>
      <radialGradient id="wheel-on" cx="0.5" cy="0.55" r="0.6">
        <stop offset="0" stop-color="#fff" />
        <stop offset="0.45" stop-color="#ffe6f6" />
        <stop offset="0.8" stop-color="#ffa0dc" />
        <stop offset="1" stop-color="#ff5ca8" />
      </radialGradient>
      <linearGradient id="wheel-tip" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.45" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="wheel-badge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#6e4bc8" />
        <stop offset="1" stop-color="#3b1e7a" />
      </linearGradient>
      <filter id="wheel-drop" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#2b1458" flood-opacity="0.45" />
      </filter>
      <filter id="wheel-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#2b1458" flood-opacity="0.35" />
      </filter>
    </defs>
  );
}

export interface WheelDrawingProps {
  /** Read once, with the sizes of the ring and the star. */
  readonly turning: Turning;
  /** For a screen reader. */
  readonly label: string;
  /** What lies at a place of the ring or at a tip of the star, drawn around 0, 0 and kept upright. */
  readonly ringLabel: (place: number) => JSX.Element;
  readonly tipLabel: (tip: number) => JSX.Element;
  /** Under the pointer, behind the label of the ring. */
  readonly badge: { readonly width: number; readonly height: number };
  readonly hubRadius: number;
  /** The text in the middle. */
  readonly children: JSX.Element;
  /** The star is out of use. */
  readonly isStarOff: boolean;
  /** The star's places that the down arrow turns. */
  readonly down: 1 | -1;
  /** Whether it can be turned now. Read at each use. */
  readonly isLive: () => boolean;
  /** The middle was tapped. */
  readonly onHub: () => void;
}

export function WheelDrawing(props: WheelDrawingProps): JSX.Element {
  const { turning, badge, hubRadius, down } = untrack(() => ({ turning: props.turning, badge: props.badge, hubRadius: props.hubRadius, down: props.down }));
  const step = ringStep(turning);
  const [ring, tips] = [placesOf(turning.ringSize), placesOf(TIPS.length)];
  let drawing!: SVGSVGElement;

  const placeOf = (event: PointerEvent): PointerPlace & { readonly distance: number } => {
    const { left, top, width, height } = drawing.getBoundingClientRect();
    const x = ((event.clientX - left) / width) * VIEW.width + VIEW.x - CENTER;
    const y = ((event.clientY - top) / height) * VIEW.height + VIEW.y - CENTER;
    return { pointerId: event.pointerId, angle: (Math.atan2(x, -y) * 180) / Math.PI, distance: Math.hypot(x, y) };
  };
  const zoneAt = (distance: number): Zone => {
    if (distance > RING_INNER) return "ring";
    return distance > hubRadius ? "star" : "hub";
  };
  const onDown = (event: PointerEvent): void => {
    const place = placeOf(event);
    const zone = zoneAt(place.distance);
    if (place.distance > RING_OUTER || !props.isLive() || (zone === "star" && props.isStarOff)) return;
    drawing.setPointerCapture(event.pointerId);
    pointerDown(turning, place, zone);
  };
  const onUp = (event: PointerEvent): void => pointerUp(turning, event.pointerId, () => props.onHub());

  const onKey = (event: KeyboardEvent): void => {
    const turn = {
      ArrowLeft: () => turnBy(turning, "ring", 1),
      ArrowRight: () => turnBy(turning, "ring", -1),
      ArrowUp: () => turnBy(turning, "star", down === 1 ? -1 : 1),
      ArrowDown: () => turnBy(turning, "star", down),
    }[event.key];
    if (turn === undefined) return;
    // The JIG player goes to another activity with an arrow key that nothing used.
    event.preventDefault();
    if (props.isLive() && !turning.isSpinning.get() && !(props.isStarOff && isVertical(event.key))) turn();
  };

  const keys = useContext(StageKeysContext);
  if (keys !== null) keys.turn = onKey;
  routedOnCleanup(() => {
    // The next wheel of the game may be there already.
    if (keys?.turn === onKey) keys.turn = undefined;
  });

  const ringTurn = (): number => turning.ring.signal() * step;
  const starTurn = (): number => turning.star.signal() * -60;
  const starOpacity = (): number => (props.isStarOff ? 0.35 : 1);
  return (
    <div class={styles["wheel"]} role="group" tabindex="0" aria-label={props.label} data-testid="wheel.wheel" onKeyDown={onKey}>
      <svg
        ref={drawing}
        class={styles["drawing"]}
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        data-moving={turning.isMoving.signal()}
        aria-hidden="true"
        onPointerDown={onDown}
        onPointerMove={(event) => pointerMove(turning, placeOf(event))}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <Paints />
        <circle cx="500" cy="528" r="506" fill="#2e1566" />
        <circle cx="500" cy="500" r="506" fill="url(#wheel-rim)" />
        <g transform={`rotate(${ringTurn()} 500 500)`}>
          <For each={ring}>{(place) => <path d={segmentPath(-place * step, step)} fill={colorOf(place, ring.length)} stroke="#fff" stroke-opacity="0.55" stroke-width="3" />}</For>
        </g>
        <path d={RING_PATH} fill="url(#wheel-gloss)" fill-rule="evenodd" />
        <path d={RING_PATH} fill="url(#wheel-shade)" fill-rule="evenodd" />
        <circle cx="500" cy="500" r="488" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="3" />
        <path d={RING_PATH} fill="url(#wheel-candy)" fill-rule="evenodd" />
        <circle cx="500" cy="500" r="474" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="5" />
        <circle cx="500" cy="500" r="372" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="4" />
        <rect x={CENTER - badge.width / 2} y={BADGE_Y - badge.height / 2} width={badge.width} height={badge.height} rx="24" fill="url(#wheel-badge)" stroke="#fff" stroke-width="3" filter="url(#wheel-drop)" />
        <rect x={CENTER - badge.width / 2 + 10} y={BADGE_Y - badge.height / 2 + 6} width={badge.width - 20} height="30" rx="15" fill="#fff" opacity="0.16" />
        <g transform={`rotate(${ringTurn()} 500 500)`}>
          <For each={ring}>
            {(place) => {
              const { x, y } = at(LABEL_RADIUS, -place * step);
              return <g transform={`translate(${x} ${y}) rotate(${-ringTurn()})`}>{untrack(() => props.ringLabel(place))}</g>;
            }}
          </For>
        </g>
        <circle cx="500" cy="500" r="366" fill="#fff" />
        <circle cx="500" cy="500" r="356" fill="url(#wheel-well)" />
        <g class={styles["star"]} opacity={starOpacity()}>
          <g transform={`rotate(${starTurn()} 500 500)`}>
            <For each={TIPS}>{(angle, tip) => <polygon points={tipPoints(angle)} fill={starIndexSignal(turning) === tip() ? "url(#wheel-on)" : "#e4d6ff"} />}</For>
            <polygon points={HEXAGON} fill="#fff7fc" />
            <For each={TRIANGLES}>{(points) => <polygon points={points} fill="none" stroke="#6a2fe0" stroke-width="12" stroke-linejoin="round" />}</For>
          </g>
        </g>
        <g transform={`rotate(${starTurn()} 500 500)`} opacity={starOpacity()}>
          <For each={TIPS}>{(angle) => <polygon points={tipPoints(angle)} fill="url(#wheel-tip)" />}</For>
          <For each={TRIANGLES}>{(points) => <polygon points={points} fill="none" stroke="#c9b5ff" stroke-width="4" stroke-linejoin="round" />}</For>
          <For each={tips}>
            {(tip) => {
              const { x, y } = at(TIP_LABEL_RADIUS, tip * 60);
              return <g transform={`translate(${x} ${y}) rotate(${-starTurn()})`}>{untrack(() => props.tipLabel(tip))}</g>;
            }}
          </For>
        </g>
        <circle cx="500" cy="500" r={hubRadius} fill="#fff" fill-opacity="0.42" stroke="#fff" stroke-opacity="0.75" stroke-width="3" />
        {props.children}
        <polygon points="466,-52 534,-52 500,4" fill="#5b2bc2" stroke="#fff" stroke-width="5" stroke-linejoin="round" filter="url(#wheel-drop)" />
        <polygon points="484,142 516,142 500,166" fill="#5b2bc2" filter="url(#wheel-drop)" />
      </svg>
    </div>
  );
}
