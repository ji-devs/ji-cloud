// The crossword grid: white squares with their numbers and letters, black ones between them.
//
// Owns: elements/src/module/word-puzzles/crossword-grid.ts. Squares are in logical order, so column 0 is the rightmost in
// Hebrew; the grid mirrors them on screen and reports arrow keys in logical terms.
// Consumers: play/base/game (the stage and the score card), edit/base/main.
// Cases: play/base/base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Repeat, Show, untrack } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./wp-crossword-grid.module.css";

/** A white square. */
export interface CrosswordSquare {
  readonly letter: string;
  readonly number?: number | undefined;
  /** In the selected word, the active square, or part of a solved word. */
  readonly state?: "word" | "active" | "locked" | undefined;
  /** Typed wrong, or filled by a hint and so not to be changed. */
  readonly mark?: "wrong" | "hinted" | undefined;
  /** The color of the solved word. */
  readonly color?: string | undefined;
  /** What a screen reader says before the letter. */
  readonly label: string;
}

export interface WpCrosswordGridHandle {
  /** Focuses the grid for typing. */
  focus(): void;
}

export interface WpCrosswordGridProps {
  readonly rows: number;
  readonly cols: number;
  /** rows × cols, row by row; undefined for a black square. */
  readonly squares: readonly (CrosswordSquare | undefined)[];
  readonly rtl: boolean;
  /** The size of a square in rem. */
  readonly cell: number;
  readonly interactive?: boolean | undefined;
  /** Typing goes to a text field, which a tablet or a phone opens its keyboard for. */
  readonly deviceKeyboard?: boolean | undefined;
  /** Without the card behind it, on the score card. */
  readonly flat?: boolean | undefined;
  readonly label: string;
  /** What a screen reader says for a square without a letter. */
  readonly emptyLabel: string;
  readonly onSquareTap?: (index: number) => void;
  readonly onKey?: (key: string) => void;
  readonly handle?: (api: WpCrosswordGridHandle) => void;
  readonly host?: HostProps;
}

/** The opacity of a solved word's color behind its letters. */
const LOCKED_ALPHA = "47";
/** Always in the text field: without it, deleting on a tablet's keyboard changes nothing and is not reported. */
const FILLER = "\u200b";
const NAMED_KEYS = ["Backspace", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const MIRRORED: Readonly<Record<string, string>> = { ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" };

/** Around the grid, in rem. Also in the style sheet. */
const PADDING = 20;

/** Whether the main way to point is a finger. */
export const isTouchScreen = (): boolean => window.matchMedia("(pointer: coarse)").matches;

export function WpCrosswordGrid(props: WpCrosswordGridProps): JSX.Element {
  const root = hostAttrs("WpCrosswordGrid", styles["host"], () => props.host);
  let field: HTMLInputElement | undefined;
  /** A field that has the focus already, as after the keyboard was put away, opens the keyboard only when it gets it anew. */
  const focus = (): void => {
    const isTouch = isTouchScreen();
    if (document.activeElement === field && isTouch) field?.blur();
    // Only a tablet's keyboard covers squares, so only there may the page move.
    field?.focus({ preventScroll: !isTouch });
  };
  untrack(() => props.handle)?.({ focus });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (props.interactive !== true || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if ((!NAMED_KEYS.includes(key) && [...key].length !== 1) || key === " ") return;
    event.preventDefault();
    const logical = props.rtl ? (MIRRORED[key] ?? key) : key;
    props.onKey?.(logical === "Delete" ? "Backspace" : logical);
  };

  /** The keyboards of tablets and phones name no key: what they type is read from the field. */
  const onInput = (input: HTMLInputElement): void => {
    const typed = input.value;
    input.value = FILLER;
    if (props.interactive !== true) return;
    const key = typed === "" ? "Backspace" : [...typed.replace(FILLER, "")].at(-1);
    if (key !== undefined) props.onKey?.(key);
  };

  const tap = (event: PointerEvent, index: number): void => {
    event.preventDefault();
    if (props.interactive === true) props.onSquareTap?.(index);
  };

  /** The field lies over the active square, which the device then keeps in sight above its keyboard. */
  const fieldPlace = (): JSX.CSSProperties => {
    const active = Math.max(0, props.squares.findIndex((square) => square?.state === "active"));
    const col = active % props.cols;
    return {
      top: `${PADDING + Math.floor(active / props.cols) * props.cell}rem`,
      left: `${PADDING + (props.rtl ? props.cols - 1 - col : col) * props.cell}rem`,
      width: `${props.cell}rem`,
      height: `${props.cell}rem`,
    };
  };

  const lockedStyle = ({ state, color }: CrosswordSquare): JSX.CSSProperties =>
    state === "locked" && color !== undefined ? { background: `${color}${LOCKED_ALPHA}`, color } : {};

  return (
    <span {...root} data-rtl={props.rtl} data-interactive={props.interactive === true} data-flat={props.flat === true} onKeyDown={onKeyDown}>
      <Show when={props.deviceKeyboard === true}>
        <input
          ref={(element) => { field = element; }}
          class={styles["field"]}
          style={fieldPlace()}
          type="text"
          form=""
          data-shadow
          aria-label={props.label}
          autocomplete="off"
          autocorrect="off"
          autocapitalize="characters"
          spellcheck="false"
          value={FILLER}
          onInput={(event) => onInput(event.currentTarget)}
        />
      </Show>
      <div
        class={styles["grid"]}
        role="grid"
        aria-label={props.label}
        tabindex={-1}
        dir="ltr"
        style={{
          "--cell": `${props.cell}rem`,
          "grid-template-columns": `repeat(${props.cols}, ${props.cell}rem)`,
          "grid-template-rows": `repeat(${props.rows}, ${props.cell}rem)`,
        }}
      >
        <Repeat count={props.rows}>
          {(row) => (
            <div role="row" class={styles["row"]}>
              <Repeat count={props.cols}>
                {(screenCol) => {
                  const index = (): number => row * props.cols + (props.rtl ? props.cols - 1 - screenCol : screenCol);
                  return (
                    <Show when={props.squares[index()]} fallback={<span class={styles["black"]} role="gridcell" aria-hidden="true" />}>
                      {(square) => (
                        <span
                          role="gridcell"
                          class={[styles["sq"], styles[square().state ?? ""], styles[square().mark ?? ""]]}
                          style={lockedStyle(square())}
                          aria-label={`${square().label} ${square().letter === "" ? props.emptyLabel : square().letter}`}
                          aria-selected={square().state === "active" ? "true" : "false"}
                          onPointerDown={(event) => tap(event, index())}
                          onClick={() => {
                            // Not before: a tablet opens its keyboard only for a finished tap.
                            if (props.interactive === true) focus();
                          }}
                        >
                          <Show when={square().number}>
                            {(number) => (
                              <span class={styles["num"]} aria-hidden="true">
                                {number()}
                              </span>
                            )}
                          </Show>
                          {square().letter}
                        </span>
                      )}
                    </Show>
                  );
                }}
              </Repeat>
            </div>
          )}
        </Repeat>
      </div>
    </span>
  );
}
