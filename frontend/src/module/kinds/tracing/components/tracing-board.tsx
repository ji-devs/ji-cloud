// The tracing board: the 1000 × 1000 glyph box with the lanes, center lines, start badges, the student's ink and the cursor.
// It decides nothing about tracing: it reports pointer positions in glyph units, and its caller says what to draw.
//
// Owns: elements/src/module/tracing/board.ts. Consumers: play/base/game, edit/gallery and the editor's canvas and stroke tool.
// Cases: tracing-board.test.tsx, board-paths.test.ts.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { createMutable } from "../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { BoardInk } from "../common/board";
import type { Point } from "../common/geometry";
import {
  BADGE,
  CENTERLINE,
  colorHex,
  GLITTER_GOLD,
  GOLD_STOPS,
  LANE_BORDER,
  LANE_FILL,
  OFF_TRACK,
  START_RING,
  TOLERANCE_BAND,
} from "../common/palette";
import { LANE_BORDER_EXTRA, LINE_WIDTH_RATIO, SPARKLE_MS } from "../config";
import { badgePositions, bubbleBox, gap, glowPaths, inkPath, startOf } from "./board-paths";
import { CursorArt } from "./cursors/cursor-art";
import { CURSOR_SIZE, CURSORS, type CursorKind } from "./cursors/cursors";
import { createReducedMotion } from "./reduced-motion";
import styles from "./tracing-board.module.css";

const STR_OOPS = "Oops, back inside the lines!";
const STR_BOARD_LABEL = "Tracing board";

/** A press on a point handle becomes a drag after this much travel, in glyph units. */
const DRAG_THRESHOLD = 8;
/** Two presses on a handle within this long delete its point. */
const DOUBLE_PRESS_MS = 400;
const SPARKLE_GAP_MS = 60;
const SPARKLE_OFFSETS = [[-22, -14], [18, -20], [4, 22]] as const;
const SPARKLE_PATH = starPath(9);
const HIGHLIGHT = "#bfd6ff";
const DEFAULT_SIZE = 760;

/** Which handle of which stroke. */
export interface PointHandle {
  readonly stroke: number;
  readonly index: number;
}

export interface TracingBoardProps {
  /** Expected strokes: SVG path data in the 1000 box. */
  strokes?: readonly string[] | undefined;
  laneWidth?: number | undefined;
  /** The outline of a letter, from a font, under the lanes. */
  guideOutline?: string | undefined;
  /** The URL of a picture, grey under the lanes. */
  guideImage?: string | undefined;
  /** Default true. */
  lanes?: boolean | undefined;
  /** Default true. */
  centerline?: boolean | undefined;
  /** Numbered start badges. */
  starts?: boolean | undefined;
  /** Direction arrows. */
  arrows?: boolean | undefined;
  /** The stroke to start next (yellow ring and parked cursor), or -1. */
  activeStroke?: number | undefined;
  /** Shows the ring, and parks the cursor at the active stroke's start. */
  hint?: boolean | undefined;
  /** A label beside the active start. */
  startLabel?: string | undefined;
  /** In glyph units; above 0 the band (lane + tolerance) shows. */
  tolerance?: number | undefined;
  /** Highlights one stroke, or -1. */
  highlightStroke?: number | undefined;
  ink?: readonly BoardInk[] | undefined;
  /** Removed ink, which fades out; under reduced motion it is not drawn. */
  fading?: readonly BoardInk[] | undefined;
  /** The pointer draws: onTrace* are called. */
  interactive?: boolean | undefined;
  /** A crosshair of the system in place of a drawn cursor. */
  systemCursor?: boolean | undefined;
  cursor?: CursorKind | undefined;
  color?: number | undefined;
  /** Shows the "Oops" bubble beside the drawing point. */
  oops?: boolean | undefined;
  oopsText?: string | undefined;
  /** The accessible name. */
  label?: string | undefined;
  /** Handles that can be dragged, for every stroke. */
  editPoints?: boolean | undefined;
  /** The handles: a flat x, y, x, y… list for each stroke. */
  handles?: readonly (readonly number[])[] | undefined;
  /** Parks the cursor at the active start also when the board is not interactive. */
  parked?: boolean | undefined;
  /** The drawn size in rem; a cursor is 96rem. */
  size?: number | undefined;
  onTraceDown?: ((point: Point) => void) | undefined;
  onTraceMove?: ((point: Point) => void) | undefined;
  onTraceUp?: ((point: Point) => void) | undefined;
  onPointMove?: ((moved: PointHandle & Point) => void) | undefined;
  onPointUp?: ((handle: PointHandle) => void) | undefined;
  onPointDelete?: ((handle: PointHandle) => void) | undefined;
  host?: HostProps | undefined;
}

interface Sparkle extends Point {
  readonly id: number;
}

/** A star with four points. */
function starPath(r: number): string {
  const inner = r * 0.3;
  return `M0 ${-r} L${inner} ${-inner} L${r} 0 L${inner} ${inner} L0 ${r} L${-inner} ${inner} L${-r} 0 L${-inner} ${-inner} Z`;
}

function handlePoints(flat: readonly number[]): Point[] {
  return Array.from({ length: Math.floor(flat.length / 2) }, (_, i) => ({ x: flat[i * 2] ?? 0, y: flat[i * 2 + 1] ?? 0 }));
}

export function TracingBoard(props: TracingBoardProps): JSX.Element {
  const root = hostAttrs("TracingBoard", styles["host"], () => props.host);
  const [goldId, arrowId] = [createUniqueId(), createUniqueId()];
  const reducedMotion = createReducedMotion();
  const pointer = createMutable<Point | null>(null);
  const sparkles = createMutable<readonly Sparkle[]>([]);
  let svg: SVGSVGElement | undefined;
  let isDrawing = false;
  let sparkleId = 0;
  let lastSparkle = 0;
  let dragged: { readonly handle: PointHandle; readonly from: Point; moved: boolean } | null = null;
  let lastPress: (PointHandle & { readonly at: number }) | null = null;
  /** The one pointer that is followed: other fingers and a resting palm are ignored. */
  let activePointer: number | null = null;

  const strokes = (): readonly string[] => props.strokes ?? [];
  const lane = (): number => props.laneWidth ?? 160;
  const lineWidth = (): number => lane() * LINE_WIDTH_RATIO;
  const badges = routedMemo(() => (props.starts === true ? badgePositions(strokes(), lane()) : []));
  const badgeRadius = (): number => Math.max(24, Math.min(40, lane() * 0.24));
  const activeStart = (): Point | null => {
    const path = strokes()[props.activeStroke ?? -1];
    return path === undefined || path === "" ? null : startOf(path);
  };
  const highlighted = (): string | undefined => strokes()[props.highlightStroke ?? -1];

  /** At the pointer, or parked at the active start. */
  const cursorPoint = (): Point | null => {
    if (props.interactive !== true) return props.parked === true ? activeStart() : null;
    if (props.systemCursor === true) return null;
    return pointer.signal() ?? (props.hint === true ? activeStart() : null);
  };
  const cursorTransform = ({ x, y }: Point): string => {
    const scale = (CURSOR_SIZE * 1000) / (props.size || DEFAULT_SIZE) / CURSOR_SIZE;
    const [left, top] = CURSORS[props.cursor ?? "pencil"].point;
    return `translate(${x - left * scale} ${y - top * scale}) scale(${scale})`;
  };

  function toGlyph(event: PointerEvent): Point | null {
    const matrix = svg?.getScreenCTM();
    if (svg === undefined || matrix === null || matrix === undefined) return null;
    const at = svg.createSVGPoint();
    at.x = event.clientX;
    at.y = event.clientY;
    const { x, y } = at.matrixTransform(matrix.inverse());
    return { x, y };
  }

  function follow(event: PointerEvent): void {
    activePointer = event.pointerId;
    svg?.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onPointerDown(event: PointerEvent): void {
    if (activePointer !== null || event.button !== 0) return;
    const p = toGlyph(event);
    if (p === null) return;
    const point = event.target instanceof Element ? event.target.getAttribute("data-point") : null;
    if (props.editPoints === true && point !== null) {
      const [stroke = 0, index = 0] = point.split(",").map(Number);
      dragged = { handle: { stroke, index }, from: p, moved: false };
      follow(event);
      return;
    }
    if (props.interactive !== true) return;
    follow(event);
    isDrawing = true;
    pointer.set(p);
    props.onTraceDown?.(p);
  }

  function onPointerMove(event: PointerEvent): void {
    if (activePointer !== null && event.pointerId !== activePointer) return;
    const p = toGlyph(event);
    if (p === null) return;
    if (dragged !== null) {
      if (!dragged.moved && gap(p, dragged.from) < DRAG_THRESHOLD) return;
      dragged.moved = true;
      props.onPointMove?.({ ...dragged.handle, ...p });
      return;
    }
    if (props.interactive !== true) return;
    pointer.set(p);
    if (!isDrawing) return;
    props.onTraceMove?.(p);
    sparkle(p);
  }

  /** A press on a handle that did not move: the second one in a row deletes its point. */
  function pressHandle({ stroke, index }: PointHandle): void {
    const [now, last] = [performance.now(), lastPress];
    lastPress = { stroke, index, at: now };
    if (last === null || last.stroke !== stroke || last.index !== index || now - last.at > DOUBLE_PRESS_MS) return;
    lastPress = null;
    props.onPointDelete?.({ stroke, index });
  }

  function onPointerUp(event: PointerEvent): void {
    if (activePointer === null || event.pointerId !== activePointer) return;
    activePointer = null;
    if (dragged !== null) {
      const { handle, moved } = dragged;
      dragged = null;
      if (moved) props.onPointUp?.(handle);
      else if (event.type === "pointerup") pressHandle(handle);
      return;
    }
    if (!isDrawing) return;
    isDrawing = false;
    props.onTraceUp?.(toGlyph(event) ?? pointer.get() ?? { x: 0, y: 0 });
  }

  function sparkle({ x, y }: Point): void {
    if (props.cursor !== "wand" || reducedMotion()) return;
    const now = performance.now();
    if (now - lastSparkle < SPARKLE_GAP_MS) return;
    lastSparkle = now;
    const id = sparkleId++;
    sparkles.update((list) => [...list, { id, x, y }]);
    setTimeout(() => sparkles.update((list) => list.filter((other) => other.id !== id)), SPARKLE_MS);
  }

  /** The same line along every stroke. */
  const alongStrokes = (color: string, width: () => number): JSX.Element => (
    <For each={strokes()} keyed={false}>
      {(d) => <path d={d()} fill="none" stroke={color} stroke-width={width()} stroke-linecap="round" stroke-linejoin="round" />}
    </For>
  );
  const inkLine = (ink: () => BoardInk, className: string | undefined): JSX.Element => (
    <Show when={inkPath(ink())}>
      {(d) => (
        <g class={className}>
          <path
            d={d()}
            fill="none"
            stroke={ink().color === GLITTER_GOLD ? `url(#${goldId})` : colorHex(ink().color)}
            stroke-width={lineWidth()}
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <Show when={ink().color === GLITTER_GOLD}>
            <path class={reducedMotion() ? undefined : styles["twinkle"]} d={d()} fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="0.1 13" stroke-linecap="round" />
          </Show>
        </g>
      )}
    </Show>
  );
  const bubble = (text: () => string, at: () => Point | null, className: string | undefined): JSX.Element => (
    <Show when={text() === "" ? null : at()}>
      {(point) => (
        <foreignObject {...bubbleBox(text(), point())} height="100" pointer-events="none">
          <div class={[styles["bubble"], className]} role="status">{text()}</div>
        </foreignObject>
      )}
    </Show>
  );

  return (
    <span {...root} data-interactive={props.interactive ?? false} data-system-cursor={props.systemCursor ?? false}>
      <svg
        ref={(element) => { svg = element; }}
        class={styles["svg"]}
        viewBox="0 0 1000 1000"
        role="img"
        aria-label={props.label ?? STR_BOARD_LABEL}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => { if (!isDrawing) pointer.set(null); }}
      >
        <defs>
          <linearGradient id={goldId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="1000">
            <For each={GOLD_STOPS}>{(color, i) => <stop offset={i() / (GOLD_STOPS.length - 1)} stop-color={color} />}</For>
          </linearGradient>
          <marker id={arrowId} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill="#e2511c" />
          </marker>
        </defs>
        <Show when={(props.guideImage ?? "") !== ""}>
          <image href={props.guideImage} x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid meet" opacity="0.45" style={{ filter: "grayscale(1)" }} />
        </Show>
        <Show when={(props.guideOutline ?? "") !== ""}>
          <path d={props.guideOutline} fill="#e4e8f2" fill-rule="nonzero" />
        </Show>
        <Show when={(props.tolerance ?? 0) > 0}>{alongStrokes(TOLERANCE_BAND, () => (props.tolerance ?? 0) * 2)}</Show>
        <Show when={props.lanes ?? true}>
          {alongStrokes(LANE_BORDER, () => lane() + LANE_BORDER_EXTRA)}
          {alongStrokes(LANE_FILL, lane)}
        </Show>
        <Show when={highlighted()}>
          {(d) => <path d={d()} fill="none" stroke={HIGHLIGHT} stroke-width={lane()} stroke-linecap="round" stroke-linejoin="round" />}
        </Show>
        <Show when={props.centerline ?? true}>
          <For each={strokes()} keyed={false}>
            {(d) => (
              <path
                d={d()}
                fill="none"
                stroke={CENTERLINE}
                stroke-width="6"
                stroke-dasharray="16 14"
                stroke-linecap="round"
                marker-end={props.arrows === true ? `url(#${arrowId})` : ""}
              />
            )}
          </For>
        </Show>
        <Show when={props.hint === true ? activeStart() : null}>
          {(start) => <circle cx={start().x} cy={start().y} r={Math.max(36, lane() * 0.42)} fill="none" stroke={START_RING} stroke-width="10" />}
        </Show>
        <For each={emitted(badges)} keyed={false}>
          {(badge, i) => (
            <>
              <circle cx={badge().x} cy={badge().y} r={badgeRadius()} fill={BADGE} stroke="#ffffff" stroke-width="4" />
              <text class={styles["badgeText"]} x={badge().x} y={badge().y + badgeRadius() * 0.38} font-size={String(badgeRadius() * 1.1)} fill="#ffffff" text-anchor="middle">
                {String(i + 1)}
              </text>
            </>
          )}
        </For>
        <For each={props.ink ?? []} keyed={false}>
          {(ink) => (
            <For each={glowPaths(ink())} keyed={false}>
              {(d) => <path d={d()} fill="none" stroke={OFF_TRACK} stroke-opacity="0.35" stroke-width={lineWidth() * 2} stroke-linecap="round" stroke-linejoin="round" />}
            </For>
          )}
        </For>
        <For each={props.ink ?? []} keyed={false}>{(ink) => inkLine(ink, undefined)}</For>
        <Show when={!reducedMotion()}>
          <For each={props.fading ?? []} keyed={false}>{(ink) => inkLine(ink, styles["fading"])}</For>
        </Show>
        <Show when={props.editPoints === true}>
          <For each={props.handles ?? []} keyed={false}>
            {(flat, stroke) => (
              <For each={handlePoints(flat())} keyed={false}>
                {(p, index) => <circle class={styles["point"]} data-point={`${stroke},${index}`} cx={p().x} cy={p().y} r="14" fill="#ffffff" stroke={BADGE} stroke-width="5" />}
              </For>
            )}
          </For>
        </Show>
        <Show when={!reducedMotion()}>
          <For each={sparkles.signal()}>
            {({ x, y }) => (
              <g class={styles["sparkle"]} pointer-events="none">
                <For each={SPARKLE_OFFSETS}>{([dx, dy]) => <path transform={`translate(${x + dx} ${y + dy})`} d={SPARKLE_PATH} fill="#f5c518" />}</For>
              </g>
            )}
          </For>
        </Show>
        <Show when={cursorPoint()}>
          {(at) => (
            <g transform={cursorTransform(at())} style={{ color: colorHex(props.color ?? 0), "pointer-events": "none" }}>
              <CursorArt kind={props.cursor ?? "pencil"} />
            </g>
          )}
        </Show>
        {bubble(() => props.startLabel ?? "", activeStart, undefined)}
        {bubble(() => (props.oops === true ? (props.oopsText ?? STR_OOPS) : ""), () => pointer.signal(), styles["oops"])}
      </svg>
    </span>
  );
}
