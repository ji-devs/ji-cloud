import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { checkIcon, emitAction, fontStyles, speakerIcon } from "../shared";

export interface WordListItem {
    text: string;
    color: string;
    found: boolean;
    /** picture URL (Pictures mode) */
    image?: string;
    hasAudio: boolean;
    playing?: boolean;
}

/**
 * "Words to find" with "N of M": text rows with a speaker each, a 3-column picture grid, or
 * speaker-only tiles. A speaker press sends `wp-action { kind: "play", index }`.
 */
@customElement("wp-word-list")
export class WordList extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: block;
                    width: 533rem;
                    box-sizing: border-box;
                    background: white;
                    border-radius: 32rem;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                    padding: 27rem 32rem;
                }
                :host([shows="pictures"]),
                :host([shows="sound"]) {
                    width: 560rem;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    margin-bottom: 11rem;
                }
                .heading {
                    font-size: 24rem;
                    font-weight: 700;
                    color: #5662a3;
                }
                .count {
                    font-size: 20rem;
                    font-weight: 600;
                    color: #2040a3;
                }
                ul {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                }
                li.row {
                    display: flex;
                    align-items: center;
                    gap: 16rem;
                    height: 64rem;
                }
                .tick {
                    width: 35rem;
                    height: 35rem;
                    border-radius: 50%;
                    box-sizing: border-box;
                    border: 3rem solid #afcbf4;
                    display: grid;
                    place-content: center;
                    flex: none;
                    color: white;
                }
                .tick.on {
                    border: 0;
                    background: var(--c);
                }
                .tick svg {
                    width: 21rem;
                    height: 21rem;
                }
                .word {
                    flex: 1;
                    font-size: 27rem;
                    font-weight: 600;
                    color: #192150;
                }
                /* clues are sentences: rows grow to fit them */
                :host([shows="clues"]) li.row {
                    height: auto;
                    min-height: 64rem;
                    padding: 8rem 0;
                }
                :host([shows="clues"]) .word {
                    font-size: 22rem;
                    font-weight: 500;
                    line-height: 1.3;
                }
                :host([shows="clues"]) .found .word {
                    text-decoration: none;
                }
                .found .word {
                    color: #606060;
                    text-decoration: line-through;
                    text-decoration-thickness: 2px;
                }
                button.speaker {
                    width: 53rem;
                    height: 53rem;
                    border-radius: 50%;
                    border: 0;
                    background: #e7f0fe;
                    color: #2565d5;
                    display: grid;
                    place-content: center;
                    cursor: pointer;
                    flex: none;
                }
                button.speaker.playing {
                    background: var(--c);
                    color: white;
                }
                button.speaker svg {
                    width: 27rem;
                    height: 27rem;
                }
                ul.tiles {
                    display: grid;
                    grid-template-columns: repeat(3, 149rem);
                    gap: 21rem;
                }
                li.tile {
                    position: relative;
                }
                button.tile {
                    width: 149rem;
                    height: 139rem;
                    border-radius: 24rem;
                    border: 3rem solid #d8e7fa;
                    background: white;
                    display: grid;
                    place-content: center;
                    justify-items: center;
                    gap: 5rem;
                    cursor: pointer;
                    font-family: inherit;
                    padding: 6rem;
                    box-sizing: border-box;
                }
                .found button.tile {
                    border: 4rem solid var(--c);
                    background: #f3f8fe;
                    opacity: 0.6;
                }
                button.tile img {
                    max-width: 110rem;
                    max-height: 80rem;
                    object-fit: contain;
                }
                button.tile .label {
                    font-size: 22rem;
                    font-weight: 600;
                    color: #192150;
                }
                button.tile .spk {
                    color: #2565d5;
                }
                button.tile .spk svg {
                    width: 27rem;
                    height: 27rem;
                }
                .badge {
                    position: absolute;
                    top: -11rem;
                    inset-inline-start: -11rem;
                    width: 37rem;
                    height: 37rem;
                    border-radius: 50%;
                    background: var(--c);
                    display: grid;
                    place-content: center;
                    border: 4rem solid white;
                    color: white;
                }
                .badge svg {
                    width: 18rem;
                    height: 18rem;
                }
            `,
        ];
    }

    @property()
    heading: string = "";

    @property()
    count: string = "";

    @property({ reflect: true })
    /** "clues": each row shows the word's clue (Assess & Review JIGs) */
    shows: "words" | "pictures" | "sound" | "clues" = "words";

    @property({ type: Array })
    items: Array<WordListItem> = [];

    /** "Hear" / "הַשְׁמָעָה:" button label prefix */
    @property()
    hearLabel: string = "Hear";

    @property()
    foundLabel: string = "found";

    private play(index: number) {
        emitAction(this, { kind: "play", index });
    }

    private renderRow(item: WordListItem, index: number) {
        return html`<li class="row ${item.found ? "found" : ""}" style="--c: ${item.color}">
            <span class="tick ${item.found ? "on" : ""}">${item.found ? checkIcon() : nothing}</span>
            <span class="word" dir="auto">${item.text}</span>
            ${item.hasAudio
                ? html`<button
                      type="button"
                      class="speaker ${item.playing ? "playing" : ""}"
                      aria-label="${this.hearLabel} ${item.text}"
                      @click=${() => this.play(index)}
                  >
                      ${speakerIcon()}
                  </button>`
                : nothing}
        </li>`;
    }

    private renderTile(item: WordListItem, index: number) {
        const showPicture = this.shows === "pictures";
        const content = showPicture
            ? item.image
                ? html`<img src=${item.image} alt="" />`
                : html`<span class="label" dir="auto">${item.text}</span>`
            : nothing;
        // a sound-only tile with no sound can't be identified: show its text
        const fallback =
            this.shows === "sound" && !item.hasAudio
                ? html`<span class="label" dir="auto">${item.text}</span>`
                : nothing;
        const label = `${this.hearLabel} ${showPicture || !item.hasAudio ? item.text : ""}${item.found ? ` (${this.foundLabel})` : ""}`;
        return html`<li class="tile ${item.found ? "found" : ""}" style="--c: ${item.color}">
            <button type="button" class="tile" aria-label=${label} @click=${() => this.play(index)}>
                ${content}${fallback}
                ${item.hasAudio ? html`<span class="spk">${speakerIcon()}</span>` : nothing}
            </button>
            ${item.found ? html`<span class="badge">${checkIcon()}</span>` : nothing}
        </li>`;
    }

    render() {
        const tiles = this.shows === "pictures" || this.shows === "sound";
        return html`
            <header>
                <span class="heading">${this.heading}</span>
                <span class="count" dir="ltr">${this.count}</span>
            </header>
            <ul class=${tiles ? "tiles" : ""} aria-label=${this.heading}>
                ${this.items.map((item, i) =>
                    tiles ? this.renderTile(item, i) : this.renderRow(item, i)
                )}
            </ul>
        `;
    }
}
