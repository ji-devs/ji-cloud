import { LitElement, html, css, customElement, property } from "lit-element";
import { unsafeSVG } from "lit-html/directives/unsafe-svg";
import { CURSOR_ORDER, cursorInner } from "../cursors";

const STR_INSIDE = "Stayed inside the lines";
const STR_ORDER = "Strokes in the right order";
const STR_UNLOCKED = "New cursors unlocked!";
const STR_STARS = "of 3 stars";

/**
 * The score card shown when every stroke is finished. The trace preview goes in the `trace`
 * slot and the buttons in the `actions` slot.
 */
@customElement("tracing-score-card")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: rgba(25, 33, 80, 0.35);
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                    z-index: 10;
                }
                .card {
                    display: grid;
                    grid-template-columns: 380rem 520rem;
                    gap: 40rem;
                    padding: 48rem;
                    border-radius: 36rem;
                    background: #ffffff;
                    box-shadow: 0 6px 18px 0 rgba(0, 0, 0, 0.2);
                }
                .trace {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: #f3f8fe;
                    border-radius: 24rem;
                }
                h2 {
                    margin: 0;
                    font-size: 44rem;
                    font-weight: 800;
                }
                .score {
                    display: flex;
                    align-items: baseline;
                    gap: 18rem;
                    margin-top: 8rem;
                }
                .number {
                    font-size: 72rem;
                    font-weight: 800;
                    color: var(--dark-blue-4, #5662a3);
                }
                .stars {
                    font-size: 44rem;
                    letter-spacing: 4rem;
                }
                .star {
                    color: #d9dce6;
                }
                .star.on {
                    color: #f5ba2b;
                }
                .bar {
                    margin-top: 18rem;
                    font-size: 20rem;
                }
                .bar-row {
                    display: flex;
                    justify-content: space-between;
                    font-weight: 600;
                }
                .track {
                    margin-top: 6rem;
                    height: 14rem;
                    border-radius: 7rem;
                    background: #e7ecf6;
                    overflow: hidden;
                }
                .fill {
                    height: 100%;
                    border-radius: 7rem;
                    background: var(--main-blue, #5590fc);
                }
                .fill.order {
                    background: #1f9d55;
                }
                .line {
                    margin-top: 16rem;
                    font-size: 20rem;
                    display: flex;
                    align-items: center;
                    gap: 10rem;
                }
                .check {
                    color: #1f9d55;
                    font-weight: 800;
                }
                .unlocked {
                    margin-top: 18rem;
                    padding: 14rem 18rem;
                    border-radius: 18rem;
                    background: #fff6dd;
                    font-size: 20rem;
                    font-weight: 600;
                }
                .unlocked .icons {
                    display: flex;
                    gap: 8rem;
                    margin-top: 8rem;
                }
                .unlocked svg {
                    width: 44rem;
                    height: 44rem;
                    color: #2565d5;
                }
                .actions {
                    margin-top: 28rem;
                    display: flex;
                    gap: 18rem;
                    justify-content: flex-end;
                }
            `,
        ];
    }

    @property()
    heading: string = "";

    @property({ type: Number })
    score: number = 0;

    @property({ type: Number })
    stars: number = 0;

    @property({ type: Number })
    inside: number = 0;

    @property({ type: Number })
    order: number = 0;

    @property()
    insideLabel: string = STR_INSIDE;

    @property()
    orderLabel: string = STR_ORDER;

    @property()
    wholeLabel: string = "";

    @property()
    bestLine: string = "";

    @property({ type: Boolean })
    unlocked: boolean = false;

    @property()
    unlockedLabel: string = STR_UNLOCKED;

    render() {
        return html`
            <div class="card" role="dialog" aria-modal="true" aria-label=${this.heading}>
                <div class="trace"><slot name="trace"></slot></div>
                <div>
                    <h2>${this.heading}</h2>
                    <div class="score">
                        <span class="number">${this.score}%</span>
                        <span class="stars" aria-label="${this.stars} ${STR_STARS}">
                            ${[1, 2, 3].map((i) => html`<span class="star ${i <= this.stars ? "on" : ""}">★</span>`)}
                        </span>
                    </div>
                    ${this.renderBar(this.insideLabel, this.inside, "")} ${this.renderBar(this.orderLabel, this.order, "order")}
                    ${this.wholeLabel ? html`<div class="line"><span class="check">✓</span>${this.wholeLabel}</div>` : ""}
                    ${this.bestLine ? html`<div class="line">${this.bestLine}</div>` : ""}
                    ${this.unlocked
                        ? html`<div class="unlocked">
                              ${this.unlockedLabel}
                              <div class="icons" aria-hidden="true">
                                  ${CURSOR_ORDER.slice(1).map(
                                      (id) => html`<svg viewBox="0 0 96 96">${unsafeSVG(cursorInner(id))}</svg>`,
                                  )}
                              </div>
                          </div>`
                        : ""}
                    <div class="actions"><slot name="actions"></slot></div>
                </div>
            </div>
        `;
    }

    private renderBar(label: string, value: number, cls: string) {
        return html`
            <div class="bar">
                <div class="bar-row"><span>${label}</span><span>${value}%</span></div>
                <div class="track" role="progressbar" aria-label=${label} aria-valuenow=${value} aria-valuemin="0" aria-valuemax="100">
                    <div class="fill ${cls}" style="width: ${Math.max(0, Math.min(100, value))}%"></div>
                </div>
            </div>
        `;
    }
}
