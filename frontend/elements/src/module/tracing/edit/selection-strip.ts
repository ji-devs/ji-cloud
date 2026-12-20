import { LitElement, html, css, customElement, property, internalProperty } from "lit-element";
import { emitAction } from "./action";

const STR_HEADING = "Letters to trace";
const STR_ONE = "One letter";
const STR_RANGE = "A range";
const STR_PICK = "Pick letters";
const STR_FROM = "From";
const STR_TO = "To";

export interface Chip {
    label: string;
    current: boolean;
}

/**
 * "Letters to trace": One / A range / Pick, From and To, and the chips. Emits
 * `tracing-action` with kinds `selection` (value one|range|pick), `range-from`, `range-to`
 * (value label), `chip` (index) and `chip-move` (index, to).
 */
@customElement("tracing-selection-strip")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 10rem;
                    padding: 14rem 18rem;
                    border-radius: 20rem;
                    background: #ffffff;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                    max-width: 560rem;
                }
                .title {
                    font-size: 20rem;
                    font-weight: 700;
                }
                .modes {
                    display: flex;
                    gap: 6rem;
                    border: none;
                    padding: 0;
                    margin: 0;
                }
                .modes label {
                    font-size: 18rem;
                    padding: 6rem 14rem;
                    border-radius: 16rem;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    cursor: pointer;
                }
                .modes input {
                    position: absolute;
                    opacity: 0;
                    width: 1px;
                    height: 1px;
                }
                .modes label.on {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                .modes input:focus-visible + span {
                    outline: 2px solid var(--dark-blue-4, #5662a3);
                    outline-offset: 4px;
                }
                .range {
                    display: flex;
                    gap: 10rem;
                    align-items: center;
                    font-size: 18rem;
                }
                select {
                    font-size: 18rem;
                    padding: 4rem 8rem;
                    border-radius: 8rem;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    font-family: inherit;
                }
                .chips {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 8rem;
                }
                .chip {
                    min-width: 44rem;
                    padding: 4rem 12rem;
                    border-radius: 18rem;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    background: #d8e7fe;
                    font-family: inherit;
                    font-size: 20rem;
                    font-weight: 600;
                    color: inherit;
                    cursor: pointer;
                }
                .chip.current {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                .chip.drop {
                    outline: 2px dashed var(--dark-blue-4, #5662a3);
                }
            `,
        ];
    }

    @property()
    heading: string = STR_HEADING;

    /** one | range | pick */
    @property()
    mode: string = "one";

    @property({ type: Array })
    modeLabels: string[] = [STR_ONE, STR_RANGE, STR_PICK];

    @property({ type: Array })
    options: string[] = [];

    @property()
    from: string = "";

    @property()
    to: string = "";

    @property()
    fromLabel: string = STR_FROM;

    @property()
    toLabel: string = STR_TO;

    @property({ type: Array })
    chips: Chip[] = [];

    @property({ type: Boolean })
    rtl: boolean = false;

    @internalProperty()
    private dragFrom: number = -1;

    @internalProperty()
    private dropAt: number = -1;

    render() {
        const modes = ["one", "range", "pick"];
        return html`
            <div class="title">${this.heading}</div>
            <div class="modes" role="radiogroup" aria-label=${this.heading}>
                ${modes.map(
                    (m, i) => html`
                        <label class=${this.mode === m ? "on" : ""}>
                            <input
                                type="radio"
                                name="mode"
                                .checked=${this.mode === m}
                                @change=${() => emitAction(this, { kind: "selection", value: m })}
                            /><span>${this.modeLabels[i]}</span>
                        </label>
                    `,
                )}
            </div>
            ${this.mode === "range"
                ? html`<div class="range">
                      <label
                          >${this.fromLabel}
                          <select @change=${(e: Event) => emitAction(this, { kind: "range-from", value: (e.target as HTMLSelectElement).value })}>
                              ${this.options.map((o) => html`<option .selected=${o === this.from} value=${o}>${o}</option>`)}
                          </select></label
                      >
                      <label
                          >${this.toLabel}
                          <select @change=${(e: Event) => emitAction(this, { kind: "range-to", value: (e.target as HTMLSelectElement).value })}>
                              ${this.options.map((o) => html`<option .selected=${o === this.to} value=${o}>${o}</option>`)}
                          </select></label
                      >
                  </div>`
                : ""}
            <div class="chips" dir=${this.rtl ? "rtl" : "ltr"}>
                ${this.chips.map(
                    (c, i) => html`<button
                        type="button"
                        class="chip ${c.current ? "current" : ""} ${this.dropAt === i ? "drop" : ""}"
                        aria-pressed=${c.current ? "true" : "false"}
                        draggable=${this.mode === "pick" ? "true" : "false"}
                        @click=${() => emitAction(this, { kind: "chip", index: i })}
                        @dragstart=${() => (this.dragFrom = i)}
                        @dragover=${(e: DragEvent) => {
                            if (this.dragFrom >= 0) {
                                e.preventDefault();
                                this.dropAt = i;
                            }
                        }}
                        @dragleave=${() => (this.dropAt = -1)}
                        @drop=${(e: DragEvent) => {
                            e.preventDefault();
                            if (this.dragFrom >= 0 && this.dragFrom !== i) {
                                emitAction(this, { kind: "chip-move", index: this.dragFrom, to: i });
                            }
                            this.dragFrom = -1;
                            this.dropAt = -1;
                        }}
                        @dragend=${() => {
                            this.dragFrom = -1;
                            this.dropAt = -1;
                        }}
                    >
                        ${c.label}
                    </button>`,
                )}
            </div>
        `;
    }
}
