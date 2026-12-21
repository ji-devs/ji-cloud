import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";

const STR_TITLE = "Questions come from the JIG's bank";
const STR_BUTTON = "Edit the question bank";
const STR_SCORED = "✓ Scores from this activity go to Jigzi tracking, per student and per question";
const STR_UNSCORED = "This activity isn't scored.";

/**
 * Assess & Review JIGs: the panel a module editor shows next to its settings. The activity's
 * questions come from the JIG's question bank, so they're edited there.
 *
 * Fires `edit-bank` when the button is clicked.
 */
@customElement("assess-review-bank-panel")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    font-family: Poppins, sans-serif;
                    margin: 12px 0;
                }
                .panel {
                    border: 2px dashed #afcbf4;
                    border-radius: 16px;
                    background-color: #f3f8fe;
                    padding: 16px;
                    display: grid;
                    gap: 10px;
                    color: #192150;
                }
                .title {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-weight: 600;
                    font-size: 15px;
                }
                .title svg {
                    width: 16px;
                    height: 16px;
                    flex: none;
                }
                .text {
                    font-size: 13px;
                    line-height: 1.45;
                    margin: 0;
                }
                ul {
                    margin: 0;
                    padding: 0;
                    list-style: none;
                    display: grid;
                    gap: 4px;
                }
                li {
                    font-size: 13px;
                    background-color: #fff;
                    border: 1px solid #d3ddea;
                    border-radius: 8px;
                    padding: 4px 8px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .more {
                    font-size: 12px;
                    color: #6b7590;
                }
                button {
                    justify-self: start;
                    background-color: #192150;
                    color: #fff;
                    border: none;
                    border-radius: 999px;
                    padding: 8px 18px;
                    font-family: inherit;
                    font-size: 14px;
                    font-weight: 500;
                    cursor: pointer;
                }
                .note {
                    font-size: 12px;
                    color: #46ba6f;
                }
                .note.unscored {
                    color: #6b7590;
                }
            `,
        ];
    }

    /** How many questions this activity plays each time */
    @property({ type: Number })
    perPlay: number = 0;

    /** How many questions the bank has (that fit this activity) */
    @property({ type: Number })
    questionCount: number = 0;

    /** The first questions, as a preview */
    @property({ type: Array })
    preview: Array<string> = [];

    /** Whether the activity is scored */
    @property({ type: Boolean })
    scored: boolean = true;

    /** The text: the card activities' (Content locked) or Word Puzzles' (list read-only) */
    @property({ type: String })
    kind: "cards" | "word-puzzles" = "cards";

    private onEdit() {
        this.dispatchEvent(new CustomEvent("edit-bank"));
    }

    render() {
        const more = this.questionCount - this.preview.length;
        const text =
            this.kind === "word-puzzles"
                ? `This activity doesn't keep its own words. Each play, ${this.perPlay} of the ${this.questionCount} answers that fit a word puzzle land here at random. To add, fix or remove a question, edit the bank — every activity updates.`
                : `This activity doesn't keep its own questions. Each play, ${this.perPlay} of the ${this.questionCount} land here at random, so step 1 · Content is locked. To add, fix or remove a question, edit the bank — every activity updates.`;
        return html`
            <div class="panel">
                <div class="title">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor" />
                        <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6" />
                    </svg>
                    ${STR_TITLE}
                </div>
                <p class="text">${text}</p>
                ${this.preview.length
                    ? html`<ul>
                          ${this.preview.map((q) => html`<li dir="auto" title=${q}>${q}</li>`)}
                      </ul>`
                    : nothing}
                ${more > 0 ? html`<div class="more">…and ${more} more</div>` : nothing}
                <button @click=${this.onEdit}>${STR_BUTTON}</button>
                <div class="note ${this.scored ? "" : "unscored"}">
                    ${this.scored ? STR_SCORED : STR_UNSCORED}
                </div>
            </div>
        `;
    }
}
