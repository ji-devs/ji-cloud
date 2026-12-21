import { css, customElement, html, property } from "lit-element";
import { nothing } from "lit-html";
import { PopupBase } from "./popup-base";

const STR_SCORE = "SCORE";
const STR_REVIEW = "Questions to review";

/** A question missed in this play, with its answer (Assess & Review JIGs) */
export interface ReviewItem {
    question: string;
    answer: string;
}
const GOLD_CUP_PATH = "entry/jig/play/jig-finish.gif";
const SILVER_CUP_PATH = "entry/jig/play/jig-finish-silver.gif";
const BRONZE_CUP_PATH = "entry/jig/play/jig-finish-bronze.gif";
const TRY_AGAIN_PATH = "entry/jig/play/jig-finish-tryagain.gif";

@customElement("jig-play-done-popup")
export class _ extends PopupBase {
    static get styles() {
        return [
            ...super.styles,
            css`
                .finish-image {
                    height: 60px;
                }
                .finish-image img-ui {
                    height: 100%;
                }
                @media (min-width: 1024px) {
                    .finish-image {
                        height: 350px;
                    }
                }
                h3 {
                    margin: 0;
                    font-size: 16px;
                    font-weight: bold;
                    color: var(--light-orange-6);
                }
                @media (min-width: 1024px) {
                    h3 {
                        font-size: 22px;
                    }
                }
                h2 {
                    margin: 0;
                    font-size: 30px;
                    font-weight: 600;
                    font-style: italic;
                    color: #ffffff;
                }
                @media (min-width: 1024px) {
                    h2 {
                        font-size: 64px;
                    }
                }
                /* with a review list the cup is smaller, so the actions keep their room */
                @media (min-width: 1024px) {
                    :host([reviewing]) .finish-image {
                        height: 150px;
                    }
                    :host([reviewing]) .top-section {
                        row-gap: 12px;
                        padding-top: 16px;
                    }
                }
                .review {
                    margin: 0 24px 16px;
                    text-align: start;
                    color: #ffffff;
                }
                .review h4 {
                    margin: 0 0 8px;
                    font-size: 14px;
                    font-weight: 600;
                    color: var(--light-orange-6);
                }
                .review ol {
                    margin: 0;
                    padding: 8px 12px;
                    list-style: none;
                    max-height: 140px;
                    overflow-y: auto;
                    border-radius: 10px;
                    background-color: rgba(255, 255, 255, 0.08);
                    display: grid;
                    gap: 8px;
                }
                .review li {
                    display: grid;
                    gap: 2px;
                    font-size: 14px;
                }
                .review .answer {
                    font-weight: 600;
                    color: #9fe3a6;
                }
                @media (min-width: 1024px) {
                    .review {
                        margin: 0 60px 24px;
                        min-width: 560px;
                    }
                    .review ol {
                        max-height: 180px;
                    }
                    .review li {
                        font-size: 16px;
                    }
                }
                .percentage {
                    font-size: 22px;
                    font-weight: 600;
                    font-style: italic;
                    color: var(--light-orange-6);
                }
                @media (min-width: 1024px) {
                    .percentage {
                        font-size: 40px;
                    }
                }
            `,
        ];
    }

    @property({ type: Number })
    score?: number;

    @property({ type: Number })
    percentage?: number;

    /** Assess & Review JIGs: questions missed in this play (at most 10); empty hides the list */
    @property({ type: Array })
    reviewItems: Array<ReviewItem> = [];

    updated() {
        this.toggleAttribute("reviewing", this.reviewItems.length > 0);
    }

    private renderReview() {
        if (this.reviewItems.length === 0) {
            return nothing;
        }
        return html`
            <section class="review">
                <h4>${STR_REVIEW}</h4>
                <ol>
                    ${this.reviewItems.map(
                        (item) => html`<li>
                            <span dir="auto">${item.question}</span>
                            <span class="answer" dir="auto">${item.answer}</span>
                        </li>`
                    )}
                </ol>
            </section>
        `;
    }

    private finishImagePath(): string | null {
        if (this.percentage === undefined) {
            return GOLD_CUP_PATH;
        }
        if (this.percentage === 0) {
            return TRY_AGAIN_PATH;
        }
        if (this.percentage <= 33) {
            return BRONZE_CUP_PATH;
        }
        if (this.percentage <= 66) {
            return SILVER_CUP_PATH;
        }
        return GOLD_CUP_PATH;
    }

    render() {
        const imagePath = this.finishImagePath();

        return html`
            ${this.renderBase(() => {
                return html`
                    <div class="finish-image">
                        ${imagePath === null
                            ? nothing
                            : html`<img-ui path="${imagePath}"></img-ui>`}
                    </div>
                    ${this.score !== undefined
                        ? html`
                            <div class="score-section">
                                <h3>${STR_SCORE}</h3>
                                <h2>
                                    ${this.score}
                                    ${this.percentage !== undefined
                                        ? html` <span class="percentage">(${this.percentage}%)</span>`
                                        : nothing}
                                </h2>
                            </div>
                        ` : nothing}
                    ${this.renderReview()}
                `;
            })}
        `;
    }
}
