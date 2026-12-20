import { LitElement, html, svg, css, customElement, property, internalProperty } from "lit-element";
import { nothing } from "lit-html";
import { fontStyles } from "./shared";

/** A highlighted line of cells, in logical order (column 0 is the rightmost in Hebrew). */
export interface GridLine {
    cells: Array<[number, number]>;
    color: string;
}

/**
 * The word search grid. Draws the letters, the found-word capsules and the current selection,
 * and reports drags and keyboard selection as `wp-cell-down` / `wp-cell-move` / `wp-cell-up`
 * with `{ row, col }` in logical order: Hebrew grids are mirrored here, not in Rust.
 */
@customElement("wp-word-search-grid")
export class WordSearchGrid extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-block;
                    position: relative;
                    background: white;
                    border-radius: calc(var(--cell) * 0.4);
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                    padding: calc(var(--cell) * 0.27);
                }
                .grid {
                    position: relative;
                    display: grid;
                    touch-action: none;
                    user-select: none;
                    -webkit-user-select: none;
                    outline: none;
                    border-radius: 8px;
                }
                :host([interactive]) .grid {
                    cursor: pointer;
                }
                .grid:focus-visible {
                    box-shadow: 0 0 0 3px #2565d5;
                }
                [role="row"] {
                    display: contents;
                }
                svg.lines {
                    position: absolute;
                    left: 0;
                    top: 0;
                    pointer-events: none;
                    overflow: visible;
                }
                .cell {
                    position: relative;
                    display: grid;
                    place-content: center;
                    font-size: calc(var(--cell) * 0.5);
                    font-weight: 600;
                    color: #192150;
                    border-radius: 50%;
                }
                .cell.focus {
                    box-shadow: inset 0 0 0 3px #2565d5;
                }
                .cell.flash {
                    background: #fff1a8;
                    animation: flash 0.5s ease-in-out 3;
                }
                @keyframes flash {
                    50% {
                        background: #fdb913;
                    }
                }
            `,
        ];
    }

    @property({ type: Number })
    size: number = 0;

    /** `size * size` letters, row-major, logical order */
    @property({ type: Array })
    cells: Array<string> = [];

    @property({ type: Boolean, reflect: true })
    rtl: boolean = false;

    /** Cell size, in rem */
    @property({ type: Number })
    cell: number = 52;

    @property({ type: Array })
    highlights: Array<GridLine> = [];

    @property({ type: Object })
    selection: GridLine | null = null;

    @property({ type: Array })
    flash: Array<[number, number]> = [];

    @property({ type: Boolean, reflect: true })
    interactive: boolean = false;

    @property()
    label: string = "";

    @internalProperty()
    private focusCell: [number, number] = [0, 0];

    @internalProperty()
    private hasFocus: boolean = false;

    private pointerId: number | null = null;
    private lastCell: [number, number] | null = null;
    private keySelecting = false;

    private screenCol(col: number) {
        return this.rtl ? this.size - 1 - col : col;
    }

    private emit(name: string, [row, col]: [number, number]) {
        this.dispatchEvent(
            new CustomEvent(name, { detail: { row, col }, bubbles: true, composed: true })
        );
    }

    /** The logical cell under a pointer, clamped to the grid */
    private cellAt(evt: PointerEvent): [number, number] {
        const grid = evt.currentTarget as HTMLElement;
        const rect = grid.getBoundingClientRect();
        const n = this.size;
        const clamp = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
        const sc = clamp(((evt.clientX - rect.left) / rect.width) * n);
        const row = clamp(((evt.clientY - rect.top) / rect.height) * n);
        return [row, this.screenCol(sc)];
    }

    private onPointerDown(evt: PointerEvent) {
        if (!this.interactive || this.pointerId !== null || this.size === 0) return;
        if (evt.pointerType === "mouse" && evt.button !== 0) return;
        evt.preventDefault();
        const grid = evt.currentTarget as HTMLElement;
        grid.setPointerCapture(evt.pointerId);
        this.pointerId = evt.pointerId;
        const cell = this.cellAt(evt);
        this.lastCell = cell;
        this.emit("wp-cell-down", cell);
    }

    private onPointerMove(evt: PointerEvent) {
        if (evt.pointerId !== this.pointerId) return;
        const cell = this.cellAt(evt);
        if (this.lastCell && cell[0] === this.lastCell[0] && cell[1] === this.lastCell[1]) return;
        this.lastCell = cell;
        this.emit("wp-cell-move", cell);
    }

    private onPointerUp(evt: PointerEvent) {
        if (evt.pointerId !== this.pointerId) return;
        this.pointerId = null;
        const cell = this.lastCell ?? this.cellAt(evt);
        this.lastCell = null;
        this.emit("wp-cell-up", cell);
    }

    private onKeyDown(evt: KeyboardEvent) {
        if (!this.interactive || this.size === 0) return;
        let [row, col] = this.focusCell;
        // arrows move on screen; columns are mirrored in Hebrew
        const right = this.rtl ? -1 : 1;
        switch (evt.key) {
            case "ArrowUp":
                row -= 1;
                break;
            case "ArrowDown":
                row += 1;
                break;
            case "ArrowLeft":
                col -= right;
                break;
            case "ArrowRight":
                col += right;
                break;
            case " ":
            case "Enter":
                evt.preventDefault();
                if (this.keySelecting) {
                    this.keySelecting = false;
                    this.emit("wp-cell-up", this.focusCell);
                } else {
                    this.keySelecting = true;
                    this.emit("wp-cell-down", this.focusCell);
                }
                return;
            case "Escape":
                if (this.keySelecting) {
                    this.keySelecting = false;
                    this.emit("wp-cell-up", this.focusCell);
                }
                return;
            default:
                return;
        }
        evt.preventDefault();
        const n = this.size;
        row = Math.max(0, Math.min(n - 1, row));
        col = Math.max(0, Math.min(n - 1, col));
        this.focusCell = [row, col];
        if (this.keySelecting) {
            this.emit("wp-cell-move", this.focusCell);
        }
    }

    private renderLine(line: GridLine, opacity: number, dot: boolean) {
        if (line.cells.length === 0) return nothing;
        const c = this.cell;
        const center = ([row, col]: [number, number]) => [
            (this.screenCol(col) + 0.5) * c,
            (row + 0.5) * c,
        ];
        const [x1, y1] = center(line.cells[0]);
        const [x2, y2] = center(line.cells[line.cells.length - 1]);
        return svg`
            <line x1=${x1} y1=${y1} x2=${x2} y2=${y2} stroke=${line.color}
                stroke-width=${c * 0.8} stroke-linecap="round" opacity=${opacity}></line>
            ${dot ? svg`<circle cx=${x2} cy=${y2} r=${c * 0.2} fill=${line.color} stroke="white" stroke-width=${c * 0.08}></circle>` : nothing}
        `;
    }

    render() {
        const n = this.size;
        const c = this.cell;
        const px = n * c;
        const flash = new Set(this.flash.map(([r, col]) => `${r},${col}`));
        const rows = [];
        for (let row = 0; row < n; row++) {
            const cells = [];
            // screen order: left to right
            for (let sc = 0; sc < n; sc++) {
                const col = this.screenCol(sc);
                const letter = this.cells[row * n + col] ?? "";
                const focused =
                    this.hasFocus && this.focusCell[0] === row && this.focusCell[1] === col;
                cells.push(html`<span
                    role="gridcell"
                    class="cell ${focused ? "focus" : ""} ${flash.has(`${row},${col}`) ? "flash" : ""}"
                    aria-label="${letter}"
                    aria-selected=${focused ? "true" : "false"}
                    >${letter}</span
                >`);
            }
            rows.push(html`<div role="row">${cells}</div>`);
        }
        return html`
            <div
                class="grid"
                role="grid"
                aria-label=${this.label}
                aria-readonly="true"
                tabindex=${this.interactive ? "0" : "-1"}
                dir="ltr"
                style="--cell: ${c}rem; width: ${px}rem; height: ${px}rem; grid-template-columns: repeat(${n}, ${c}rem); grid-template-rows: repeat(${n}, ${c}rem);"
                @pointerdown=${this.onPointerDown}
                @pointermove=${this.onPointerMove}
                @pointerup=${this.onPointerUp}
                @pointercancel=${this.onPointerUp}
                @keydown=${this.onKeyDown}
                @focus=${() => (this.hasFocus = true)}
                @blur=${() => (this.hasFocus = false)}
            >
                <svg class="lines" viewBox="0 0 ${px} ${px}" aria-hidden="true" style="width: ${px}rem; height: ${px}rem;">
                    ${this.highlights.map((line) => this.renderLine(line, 0.28, false))}
                    ${this.selection ? this.renderLine(this.selection, 0.45, true) : nothing}
                </svg>
                ${rows}
            </div>
        `;
    }

    updated() {
        this.style.setProperty("--cell", `${this.cell}rem`);
    }
}
