import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { backspaceIcon, emitAction, emitKey, fontStyles, speakerIcon } from "../shared";

export interface ClueListItem {
    number: number;
    text: string;
    solved: boolean;
    current: boolean;
    /** the entry index, sent back when tapped */
    index: number;
}

/**
 * The crossword clue panel: the current clue large with its picture and speaker, then the
 * Across and Down lists, then the keyboard or letter tiles (slot "input").
 * Sends `wp-action` with kind "clue" (index) or "play-clue".
 */
@customElement("wp-clue-panel")
export class CluePanel extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 19rem;
                    width: 987rem;
                    box-sizing: border-box;
                    background: white;
                    border-radius: 32rem;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                    padding: 27rem 32rem;
                }
                .current {
                    display: flex;
                    gap: 27rem;
                    align-items: center;
                    background: #f3f8fe;
                    border-radius: 24rem;
                    padding: 16rem 21rem;
                }
                .current img {
                    width: 96rem;
                    height: 96rem;
                    object-fit: contain;
                    border-radius: 12rem;
                    background: white;
                }
                .current .text {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 5rem;
                }
                .meta {
                    font-size: 20rem;
                    font-weight: 700;
                    color: #5662a3;
                }
                .clue {
                    font-size: 32rem;
                    font-weight: 700;
                    color: #192150;
                }
                button.speaker {
                    width: 75rem;
                    height: 75rem;
                    border-radius: 50%;
                    border: 0;
                    background: #2565d5;
                    color: white;
                    display: grid;
                    place-content: center;
                    cursor: pointer;
                    flex: none;
                }
                button.speaker svg {
                    width: 32rem;
                    height: 32rem;
                }
                .lists {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 21rem;
                }
                .list-heading {
                    font-size: 17rem;
                    font-weight: 700;
                    color: #2040a3;
                }
                ul {
                    list-style: none;
                    margin: 5rem 0 0;
                    padding: 0;
                }
                li button {
                    display: flex;
                    gap: 11rem;
                    align-items: baseline;
                    width: 100%;
                    padding: 5rem 11rem;
                    border-radius: 11rem;
                    border: 0;
                    background: transparent;
                    font-family: inherit;
                    font-size: 19rem;
                    color: #272727;
                    text-align: start;
                    cursor: pointer;
                }
                li button.current {
                    background: #d8e7fa;
                }
                li button.solved {
                    color: #606060;
                    text-decoration: line-through;
                }
                li strong {
                    color: #5662a3;
                }
                .input {
                    border-top: 1px solid #e7f0fe;
                    padding-top: 8rem;
                }
            `,
        ];
    }

    /** "3 Across · 7 letters" */
    @property()
    meta: string = "";

    @property()
    clue: string = "";

    @property()
    image: string = "";

    @property({ type: Boolean })
    hasAudio: boolean = false;

    @property()
    hearClueLabel: string = "Hear the clue";

    @property()
    acrossLabel: string = "Across";

    @property()
    downLabel: string = "Down";

    @property({ type: Array })
    across: Array<ClueListItem> = [];

    @property({ type: Array })
    down: Array<ClueListItem> = [];

    private renderList(label: string, items: Array<ClueListItem>) {
        if (items.length === 0) return html`<div></div>`;
        return html`<div>
            <span class="list-heading">${label}</span>
            <ul aria-label=${label}>
                ${items.map(
                    (item) => html`<li>
                        <button
                            type="button"
                            class="${item.current ? "current" : ""} ${item.solved ? "solved" : ""}"
                            aria-current=${item.current ? "true" : "false"}
                            @click=${() => emitAction(this, { kind: "clue", index: item.index })}
                        >
                            <strong>${item.number}</strong><span dir="auto">${item.text}</span>
                        </button>
                    </li>`
                )}
            </ul>
        </div>`;
    }

    render() {
        return html`
            <div class="current">
                ${this.image ? html`<img src=${this.image} alt="" />` : nothing}
                <div class="text">
                    <span class="meta">${this.meta}</span>
                    <span class="clue" dir="auto">${this.clue}</span>
                </div>
                ${this.hasAudio
                    ? html`<button
                          type="button"
                          class="speaker"
                          aria-label=${this.hearClueLabel}
                          @click=${() => emitAction(this, { kind: "play-clue" })}
                      >
                          ${speakerIcon()}
                      </button>`
                    : nothing}
            </div>
            <div class="lists">
                ${this.renderList(this.acrossLabel, this.across)}
                ${this.renderList(this.downLabel, this.down)}
            </div>
            <div class="input"><slot name="input"></slot></div>
        `;
    }
}

/** The on-screen keyboard: rows of letter keys plus backspace. Sends `wp-key`. */
@customElement("wp-keyboard")
export class Keyboard extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 8rem;
                }
                .row {
                    display: flex;
                    gap: 8rem;
                    justify-content: center;
                }
                button {
                    width: 53rem;
                    height: 59rem;
                    border-radius: 11rem;
                    border: 0;
                    background: #f3f8fe;
                    box-shadow: 0 2px 0 #afcbf4;
                    font-family: inherit;
                    font-size: 23rem;
                    font-weight: 600;
                    color: #192150;
                    cursor: pointer;
                }
                button:active {
                    transform: translateY(1px);
                }
                button.back {
                    width: 85rem;
                    background: #d8e7fa;
                    display: grid;
                    place-content: center;
                }
                button.back svg {
                    width: 29rem;
                    height: 29rem;
                }
            `,
        ];
    }

    @property({ type: Array })
    rows: Array<Array<string>> = [];

    @property({ type: Boolean, reflect: true })
    rtl: boolean = false;

    @property()
    deleteLabel: string = "Delete letter";

    render() {
        const last = this.rows.length - 1;
        return html`${this.rows.map(
            (row, i) => html`<div class="row" dir=${this.rtl ? "rtl" : "ltr"}>
                ${row.map(
                    (key) => html`<button type="button" @click=${() => emitKey(this, key)}>
                        ${key}
                    </button>`
                )}
                ${i === last
                    ? html`<button
                          type="button"
                          class="back"
                          aria-label=${this.deleteLabel}
                          @click=${() => emitKey(this, "Backspace")}
                      >
                          ${backspaceIcon()}
                      </button>`
                    : nothing}
            </div>`
        )}`;
    }
}

/** Letter tiles: the current word's letters shuffled plus decoys. Sends `wp-key`. */
@customElement("wp-letter-tiles")
export class LetterTiles extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 11rem;
                    justify-content: center;
                }
                button {
                    width: 69rem;
                    height: 69rem;
                    border-radius: 16rem;
                    border: 3rem solid #afcbf4;
                    background: white;
                    font-family: inherit;
                    font-size: 32rem;
                    font-weight: 700;
                    color: #192150;
                    cursor: pointer;
                    box-shadow: 0 3px 0 #afcbf4;
                }
                button.back {
                    width: 96rem;
                    background: #d8e7fa;
                    display: grid;
                    place-content: center;
                }
                button.back svg {
                    width: 29rem;
                    height: 29rem;
                }
            `,
        ];
    }

    @property({ type: Array })
    tiles: Array<string> = [];

    @property()
    deleteLabel: string = "Delete letter";

    render() {
        return html`${this.tiles.map(
                (key) => html`<button type="button" @click=${() => emitKey(this, key)}>
                    ${key}
                </button>`
            )}<button
                type="button"
                class="back"
                aria-label=${this.deleteLabel}
                @click=${() => emitKey(this, "Backspace")}
            >
                ${backspaceIcon()}
            </button>`;
    }
}
