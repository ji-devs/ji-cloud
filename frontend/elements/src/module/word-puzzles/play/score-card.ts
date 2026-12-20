import { LitElement, html, css, customElement, property } from "lit-element";
import { checkIcon, fontStyles, starIcon } from "../shared";

export interface ScoreRow {
    label: string;
    value: string;
}

/**
 * The score card over a dimmed stage: the finished grid in miniature (slot "grid"), the title,
 * score and stars, the stat rows, the best-score line and the buttons (slot "actions").
 */
@customElement("wp-score-card")
export class ScoreCard extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    z-index: 20;
                    display: grid;
                    place-items: center;
                    background: rgba(25, 33, 80, 0.55);
                }
                .card {
                    width: 1300rem;
                    background: white;
                    border-radius: 43rem;
                    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.2);
                    padding: 53rem 64rem;
                    box-sizing: border-box;
                    display: grid;
                    grid-template-columns: auto 1fr;
                    gap: 64rem;
                    align-items: center;
                }
                .side {
                    display: flex;
                    flex-direction: column;
                    gap: 19rem;
                }
                h2 {
                    margin: 0;
                    font-size: 48rem;
                    font-weight: 900;
                    color: #5662a3;
                    letter-spacing: -0.5rem;
                }
                .score {
                    display: flex;
                    align-items: center;
                    gap: 27rem;
                }
                .value {
                    font-size: 96rem;
                    font-weight: 800;
                    line-height: 1;
                    color: #2040a3;
                }
                .value small {
                    font-size: 43rem;
                }
                .stars {
                    display: flex;
                    gap: 8rem;
                }
                .stars svg {
                    width: 48rem;
                    height: 48rem;
                }
                .row {
                    display: flex;
                    justify-content: space-between;
                    font-size: 21rem;
                    color: #272727;
                    padding: 11rem 0;
                    border-bottom: 1px solid #e7f0fe;
                }
                .row strong {
                    color: #192150;
                }
                .best {
                    display: flex;
                    align-items: center;
                    gap: 11rem;
                    font-size: 19rem;
                    color: #2040a3;
                    font-weight: 600;
                }
                .best .ok {
                    width: 27rem;
                    height: 27rem;
                    border-radius: 50%;
                    background: #1f9d55;
                    color: white;
                    display: grid;
                    place-content: center;
                }
                .best .ok svg {
                    width: 16rem;
                    height: 16rem;
                }
                .actions {
                    display: flex;
                    gap: 16rem;
                    margin-top: 5rem;
                }
            `,
        ];
    }

    @property()
    heading: string = "";

    @property({ type: Number })
    score: number = 0;

    @property({ type: Number })
    stars: number = 1;

    @property()
    starsLabel: string = "stars";

    @property({ type: Array })
    rows: Array<ScoreRow> = [];

    @property()
    bestLine: string = "";

    @property({ type: Boolean })
    savedBest: boolean = false;

    render() {
        return html`<div class="card" role="dialog" aria-modal="true" aria-label=${this.heading}>
            <div class="grid"><slot name="grid"></slot></div>
            <div class="side">
                <h2>${this.heading}</h2>
                <div class="score">
                    <span class="value" dir="ltr">${this.score}<small>%</small></span>
                    <span class="stars" role="img" aria-label="${this.stars} / 3 ${this.starsLabel}">
                        ${[1, 2, 3].map((n) => starIcon(36, n <= this.stars))}
                    </span>
                </div>
                <div>
                    ${this.rows.map(
                        (row) => html`<div class="row">
                            <span>${row.label}</span><strong dir="ltr">${row.value}</strong>
                        </div>`
                    )}
                </div>
                <span class="best">
                    ${this.savedBest ? html`<span class="ok">${checkIcon()}</span>` : ""}
                    ${this.bestLine}
                </span>
                <div class="actions"><slot name="actions"></slot></div>
            </div>
        </div>`;
    }
}
