import { LitElement, html, css, customElement, property } from "lit-element";

const STR_INSIDE = "Inside the lines";
const STR_BAND = "Still counts";
const STR_OFF = "Off track";

/** The editor canvas: selection strip at the top left, the board in the middle, actions and legend below. */
@customElement("tracing-edit-canvas")
export class TracingEditCanvas extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: grid;
                    grid-template-columns: 1fr auto 1fr;
                    grid-template-rows: 1fr auto;
                    align-items: center;
                    justify-items: center;
                    padding: 24rem;
                    box-sizing: border-box;
                    pointer-events: none;
                }
                ::slotted(*) {
                    pointer-events: auto;
                }
                .strip {
                    position: absolute;
                    top: 24rem;
                    left: 24rem;
                    z-index: 1;
                }
                .board {
                    grid-column: 2;
                    grid-row: 1;
                }
                .side {
                    grid-column: 3;
                    grid-row: 1;
                    justify-self: start;
                    margin-left: 32rem;
                }
                .bottom {
                    grid-column: 1 / span 3;
                    grid-row: 2;
                    display: flex;
                    gap: 24rem;
                    align-items: center;
                }
            `,
        ];
    }

    render() {
        return html`
            <div class="strip"><slot name="strip"></slot></div>
            <div class="board"><slot name="board"></slot></div>
            <div class="side"><slot name="side"></slot></div>
            <div class="bottom"><slot name="bottom"></slot></div>
        `;
    }
}

/** The three-part legend under the Settings canvas. */
@customElement("tracing-legend")
export class TracingLegend extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    gap: 24rem;
                    padding: 10rem 20rem;
                    border-radius: 20rem;
                    background: #ffffff;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    font-family: Poppins, sans-serif;
                    font-size: 18rem;
                    color: var(--dark-blue-8, #192150);
                }
                span {
                    display: flex;
                    align-items: center;
                    gap: 8rem;
                }
                i {
                    width: 28rem;
                    height: 18rem;
                    border-radius: 6rem;
                    display: inline-block;
                }
            `,
        ];
    }

    @property()
    band: string = STR_BAND;

    render() {
        return html`
            <span><i style="background:#f3f8fe;border:2rem solid #5662a3"></i>${STR_INSIDE}</span>
            <span><i style="background:#ffe1a7"></i>${this.band}</span>
            <span><i style="background:rgba(255,102,57,0.35)"></i>${STR_OFF}</span>
        `;
    }
}
