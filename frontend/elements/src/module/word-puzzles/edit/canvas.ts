import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { emitAction, fontStyles, refreshIcon, shuffleIcon } from "../shared";

/**
 * The editor canvas: a toolbar (grid size, Shuffle grid / Rearrange), the grid preview in the
 * middle, a note and a caption at the bottom. Sits over the theme background.
 */
@customElement("wp-edit-canvas")
export class EditCanvas extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: grid;
                    grid-template-rows: auto 1fr auto;
                    padding: 21rem;
                    box-sizing: border-box;
                }
                .toolbar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 16rem;
                    min-height: 50rem;
                }
                .center {
                    display: grid;
                    place-items: center;
                    min-height: 0;
                }
                .bottom {
                    display: flex;
                    flex-direction: column;
                    gap: 8rem;
                    align-items: flex-start;
                }
                .caption {
                    margin: 0;
                    font-size: 17rem;
                    color: #606060;
                    background: rgba(255, 255, 255, 0.85);
                    border-radius: 8rem;
                    padding: 2rem 8rem;
                }
                .note {
                    font-size: 17rem;
                    font-weight: 600;
                    color: #2040a3;
                    background: #fffde6;
                    border: 1px solid #ffe13c;
                    border-radius: 12rem;
                    padding: 6rem 14rem;
                }
                .empty {
                    font-size: 28rem;
                    color: #5662a3;
                    background: rgba(255, 255, 255, 0.85);
                    border-radius: 16rem;
                    padding: 20rem 32rem;
                    text-align: center;
                    max-width: 900rem;
                }
            `,
        ];
    }

    @property()
    caption: string = "";

    @property()
    note: string = "";

    /** shown instead of the grid when there is nothing to preview */
    @property()
    empty: string = "";

    render() {
        return html`
            <div class="toolbar">
                <div><slot name="toolbar-start"></slot></div>
                <div><slot name="toolbar-end"></slot></div>
            </div>
            <div class="center">
                ${this.empty
                    ? html`<div class="empty" role="status">${this.empty}</div>`
                    : html`<slot></slot>`}
            </div>
            <div class="bottom">
                ${this.note ? html`<span class="note" role="status">${this.note}</span>` : nothing}
                ${this.caption ? html`<p class="caption">${this.caption}</p>` : nothing}
                <slot name="bottom"></slot>
            </div>
        `;
    }
}

/** "Grid size" select: Auto (N × N), 8 × 8, 10 × 10, 12 × 12. */
@customElement("wp-grid-size")
export class GridSizeSelect extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-flex;
                    align-items: center;
                    gap: 13rem;
                    background: #f3f8fe;
                    border-radius: 19rem;
                    padding: 11rem 16rem;
                }
                label {
                    font-size: 17rem;
                    font-weight: 600;
                    color: #5662a3;
                }
                select {
                    height: 43rem;
                    border-radius: 13rem;
                    border: 1px solid #afcbf4;
                    padding: 0 8rem;
                    font-family: inherit;
                    font-size: 19rem;
                    color: #2040a3;
                    background: white;
                }
            `,
        ];
    }

    /** "auto", "8", "10" or "12" */
    @property()
    value: string = "auto";

    /** the Auto size right now */
    @property({ type: Number })
    auto: number = 10;

    updated() {
        const select = this.shadowRoot?.querySelector("select");
        if (select && select.value !== this.value) select.value = this.value;
    }

    render() {
        const options: Array<[string, string]> = [
            ["auto", `Auto (${this.auto} × ${this.auto})`],
            ["8", "8 × 8"],
            ["10", "10 × 10"],
            ["12", "12 × 12"],
        ];
        return html`<label for="s">Grid size</label>
            <select
                id="s"
                @change=${(e: Event) =>
                    emitAction(this, {
                        kind: "grid-size",
                        value: (e.target as HTMLSelectElement).value,
                    })}
            >
                ${options.map(
                    ([v, l]) => html`<option value=${v} ?selected=${this.value === v}>${l}</option>`
                )}
            </select>`;
    }
}

/** An outline pill button: Shuffle grid, Rearrange. */
@customElement("wp-pill-button")
export class PillButton extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                button {
                    height: 45rem;
                    padding: 0 21rem;
                    border-radius: 23rem;
                    border: 1px solid #387af4;
                    background: white;
                    color: #2565d5;
                    font-family: inherit;
                    font-size: 19rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    gap: 10rem;
                }
                button:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                svg {
                    width: 21rem;
                    height: 21rem;
                }
            `,
        ];
    }

    @property()
    icon: "" | "shuffle" | "refresh" = "";

    @property({ type: Boolean })
    disabled: boolean = false;

    render() {
        const icon =
            this.icon === "shuffle" ? shuffleIcon() : this.icon === "refresh" ? refreshIcon() : nothing;
        return html`<button type="button" ?disabled=${this.disabled}>${icon}<slot></slot></button>`;
    }
}
