// The squares. In 3D they are in the scene, and the buttons here are over them for the keyboard and for screen readers;
// without it they are the board.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { routedEffect } from "../../../../../lib/routed";
import { ArtifactPicture } from "../../common/artifact-picture";
import { canBrush, strike, wipe, wipeSome, type Game, type Square } from "../game/state";
import styles from "./view.module.css";

const STR_BOARD = "Dig site";
const STR_NOT_DUG = "not dug";
const STR_PARTLY = "partly dug";
const STR_EMPTY = "empty";
const STR_DIRTY = "something is here, covered in dirt";

/** px between two points of a stroke of the brush. */
const STROKE_STEP = 8;
/** The tool stays a moment where a finger was. */
const PUT_AWAY_MS = 450;

interface Place {
  readonly square: Square;
  /** In the square, 0 to 1. */
  readonly x: number;
  readonly y: number;
}

type Point = Pick<MouseEvent, "clientX" | "clientY">;

export interface BoardProps {
  /** Read once. */
  readonly game: Game;
  readonly layout: Mutable<number>;
}

export function Board(props: BoardProps): JSX.Element {
  const { game, layout } = untrack(() => ({ game: props.game, layout: props.layout }));
  const perSide = game.settings.grid_size;
  /** The square that the Tab key goes to. */
  const current = createMutable(0);
  let board: HTMLElement | undefined;
  /** The last point of a stroke, on the page; undefined while the brush is up. */
  let stroke: Point | undefined;

  const buttonOf = (index: number): HTMLElement | null | undefined => board?.querySelector<HTMLElement>(`[data-square="${index}"]`);
  const placeAt = ({ clientX, clientY }: Point): Place | undefined => {
    const { squares } = game.round.get();
    const scene = game.scene.get();
    if (scene !== null) {
      const point = scene.squareAt(clientX, clientY);
      const square = point === undefined ? undefined : squares[point.square];
      return point === undefined || square === undefined ? undefined : { square, x: point.x, y: point.y };
    }
    const button = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-square]");
    const square = squares[Number(button?.dataset["square"])];
    if (button === null || button === undefined || square === undefined) return undefined;
    const { left, top, width, height } = button.getBoundingClientRect();
    return { square, x: (clientX - left) / width, y: (clientY - top) / height };
  };

  const press = (event: PointerEvent): void => {
    const scene = game.scene.get();
    scene?.pointTo(event.clientX, event.clientY);
    if (game.tool.get() !== "brush") return;
    scene?.sweep(true);
    const place = placeAt(event);
    stroke = event;
    if (place !== undefined && canBrush(game, place.square)) wipe(game, place.square, place.x, place.y);
  };
  const move = (event: PointerEvent): void => {
    game.scene.get()?.pointTo(event.clientX, event.clientY);
    if (stroke === undefined) return;
    // The whole way from the last point: a fast stroke has few of them.
    const [from, dx, dy] = [stroke, event.clientX - stroke.clientX, event.clientY - stroke.clientY];
    const steps = Math.ceil(Math.hypot(dx, dy) / STROKE_STEP);
    for (let step = 1; step <= steps; step += 1) {
      const place = placeAt({ clientX: from.clientX + (dx * step) / steps, clientY: from.clientY + (dy * step) / steps });
      if (place !== undefined) wipe(game, place.square, place.x, place.y);
    }
    stroke = event;
  };
  const release = (event: PointerEvent): void => {
    stroke = undefined;
    const scene = game.scene.get();
    scene?.sweep(false);
    if (event.pointerType !== "mouse") setTimeout(() => scene?.putAway(), PUT_AWAY_MS);
  };

  const byKeyboard = (square: Square): void => {
    const scene = game.scene.get();
    scene?.aimAt(square.index);
    if (game.tool.get() !== "brush") {
      strike(game, square);
      return;
    }
    scene?.sweep(true);
    setTimeout(() => scene?.sweep(false), PUT_AWAY_MS);
    if (canBrush(game, square)) wipeSome(game, square);
  };
  const click = (event: MouseEvent): void => {
    // A click by a key has no count and no place.
    if (event.detail === 0) {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-square]") : null;
      const square = game.round.get().squares[Number(button?.dataset["square"])];
      if (square !== undefined) byKeyboard(square);
      return;
    }
    const place = game.tool.get() === "brush" ? undefined : placeAt(event);
    if (place === undefined) return;
    current.setNeq(place.square.index);
    strike(game, place.square);
  };
  const moveFocus = (event: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perSide, ArrowUp: -perSide }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    const [from, to] = [current.get(), current.get() + by];
    const isSameRow = Math.floor(from / perSide) === Math.floor(to / perSide);
    if (to < 0 || to >= perSide ** 2 || (Math.abs(by) === 1 && !isSameRow)) return;
    current.set(to);
    buttonOf(to)?.focus({ preventScroll: true });
  };

  routedEffect(
    () => game.screen.signal().kind === "dig",
    (isDigging) => {
      if (isDigging) buttonOf(current.get())?.focus({ preventScroll: true });
    },
  );

  const labelOf = ({ index, find, look }: Square): string => {
    const { depth, state } = look.signal();
    const what = { soil: depth === 0 ? STR_NOT_DUG : STR_PARTLY, empty: STR_EMPTY, found: STR_DIRTY, clean: find?.artifact.name ?? STR_EMPTY }[state];
    return `Row ${Math.floor(index / perSide) + 1}, square ${(index % perSide) + 1}: ${what}`;
  };
  /** Over its square of the scene. */
  const placeOver = (index: number): JSX.CSSProperties | undefined => {
    const scene = game.scene.signal();
    layout.signal();
    if (scene === null) return undefined;
    const { x, y, width, height } = scene.boxOf(index);
    return { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` };
  };
  return (
    <div
      class={[styles["board"], game.scene.signal() === null && styles["flat"]]}
      style={{ "--squares": String(perSide) }}
      role="group"
      aria-label={`${STR_BOARD}, ${perSide} × ${perSide}`}
      data-tool={game.tool.signal()}
      ref={(element) => {
        board = element;
      }}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={() => game.scene.get()?.putAway()}
      onClick={click}
      onKeyDown={moveFocus}
    >
      <For each={game.round.signal().squares}>
        {(square) => (
          <button
            type="button"
            class={styles["square"]}
            style={placeOver(square.index)}
            data-square={square.index}
            data-state={square.look.signal().state}
            data-depth={square.look.signal().depth}
            aria-label={labelOf(square)}
            tabindex={current.signal() === square.index ? 0 : -1}
            onFocus={() => current.setNeq(square.index)}
          >
            <Show when={game.scene.signal() === null && square.look.signal().state !== "soil" ? square.find : undefined}>
              {(find) => (
                <span class={styles["buried"]} style={{ "--dirt": String(square.dirtLeft.signal()) }}>
                  <ArtifactPicture artifact={find().artifact} class={styles["picture"]} />
                </span>
              )}
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}
