import { LitElement, html, css, customElement, property } from "lit-element";
import { emitKey, fontStyles } from "./shared";

/** One white square. `null` in the list is a black (empty) square. */
export interface CrosswordSquare {
    letter: string;
    number?: number;
    /** in the selected word / the active square / typed wrong / part of a solved word */
    state?: "word" | "active" | "wrong" | "locked";
    /** the solved word's colour */
    color?: string;
    /** read by screen readers, e.g. "3 Across, letter 2" */
    label?: string;
}

/**
 * The crossword grid. Squares are in logical order (column 0 is the rightmost in Hebrew; this
 * element mirrors them). Tapping a square sends `wp-square-tap { index }`; typing on the
 * physical keyboard while the grid has focus sends `wp-key { key }`.
 */
@customElement("wp-crossword-grid")
export class CrosswordGrid extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-block;
                    background: white;
                    border-radius: 20rem;
                    padding: 20rem;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                }
                :host([flat]) {
                    background: #f3f8fe;
                    box-shadow: none;
                }
                .grid {
                    display: grid;
                    padding: 2px 0 0 2px;
                    outline: none;
                    border-radius: 6px;
                }
                .grid:focus-visible {
                    box-shadow: 0 0 0 3px #2565d5;
                }
                [role="row"] {
                    display: contents;
                }
                .black {
                    width: var(--cell);
                    height: var(--cell);
                }
                .sq {
                    position: relative;
                    box-sizing: border-box;
                    width: var(--cell);
                    height: var(--cell);
                    margin: -1px 0 0 -1px;
                    display: grid;
                    place-content: center;
                    background: white;
                    border: 2px solid #5662a3;
                    font-size: calc(var(--cell) * 0.5);
                    font-weight: 700;
                    color: #192150;
                    padding: 0;
                    font-family: inherit;
                }
                :host([interactive]) .sq {
                    cursor: pointer;
                }
                .sq.word {
                    background: #d8e7fa;
                }
                .sq.active {
                    background: #fff1a8;
                    border: 3px solid #2565d5;
                    z-index: 1;
                }
                .sq.wrong {
                    color: #c2410c;
                }
                .num {
                    position: absolute;
                    left: 4px;
                    top: 2px;
                    font-size: max(11px, calc(var(--cell) * 0.22));
                    font-weight: 600;
                    color: #5662a3;
                    line-height: 1;
                }
                :host([rtl]) .num {
                    left: auto;
                    right: 4px;
                }
            `,
        ];
    }

    @property({ type: Number })
    rows: number = 0;

    @property({ type: Number })
    cols: number = 0;

    /** `rows * cols`, row-major, logical order */
    @property({ type: Array })
    squares: Array<CrosswordSquare | null> = [];

    @property({ type: Boolean, reflect: true })
    rtl: boolean = false;

    /** Square size, in rem */
    @property({ type: Number })
    cell: number = 66;

    @property({ type: Boolean, reflect: true })
    interactive: boolean = false;

    /** No card background (score card) */
    @property({ type: Boolean, reflect: true })
    flat: boolean = false;

    @property()
    label: string = "";

    private onKeyDown(evt: KeyboardEvent) {
        if (!this.interactive || evt.ctrlKey || evt.metaKey || evt.altKey) return;
        const key = evt.key;
        const nav = ["Backspace", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
        if (nav.includes(key) || [...key].length === 1) {
            if (key === " ") return;
            evt.preventDefault();
            // arrows are reported in logical terms: left/right swap in Hebrew
            let logical = key;
            if (this.rtl && key === "ArrowLeft") logical = "ArrowRight";
            else if (this.rtl && key === "ArrowRight") logical = "ArrowLeft";
            emitKey(this, logical === "Delete" ? "Backspace" : logical);
        }
    }

    private tap(index: number) {
        if (!this.interactive) return;
        this.dispatchEvent(
            new CustomEvent("wp-square-tap", { detail: { index }, bubbles: true, composed: true })
        );
        (this.shadowRoot?.querySelector(".grid") as HTMLElement | null)?.focus();
    }

    render() {
        const { rows, cols } = this;
        const out = [];
        for (let row = 0; row < rows; row++) {
            const line = [];
            for (let sc = 0; sc < cols; sc++) {
                const col = this.rtl ? cols - 1 - sc : sc;
                const index = row * cols + col;
                const sq = this.squares[index];
                if (!sq) {
                    line.push(html`<span class="black" role="gridcell" aria-hidden="true"></span>`);
                    continue;
                }
                const style =
                    sq.state === "locked" && sq.color
                        ? `background: ${sq.color}47; color: ${sq.color};`
                        : "";
                line.push(html`<span
                    role="gridcell"
                    class="sq ${sq.state ?? ""}"
                    style=${style}
                    aria-label="${sq.label ?? ""} ${sq.letter || "empty"}"
                    aria-selected=${sq.state === "active" ? "true" : "false"}
                    @pointerdown=${(e: Event) => {
                        e.preventDefault();
                        this.tap(index);
                    }}
                    >${sq.number ? html`<span class="num" aria-hidden="true">${sq.number}</span>` : ""}${sq.letter}</span
                >`);
            }
            out.push(html`<div role="row">${line}</div>`);
        }
        const c = this.cell;
        return html`<div
            class="grid"
            role="grid"
            aria-label=${this.label}
            tabindex=${this.interactive ? "0" : "-1"}
            dir="ltr"
            style="--cell: ${c}rem; grid-template-columns: repeat(${cols}, ${c}rem); grid-template-rows: repeat(${rows}, ${c}rem);"
            @keydown=${this.onKeyDown}
        >
            ${out}
        </div>`;
    }
}
