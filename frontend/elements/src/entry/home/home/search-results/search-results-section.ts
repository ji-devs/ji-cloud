import { LitElement, html, css, customElement, property, query, state } from "lit-element";

export type Kind = "jig" | "resource" | "playlist";

const STR_JIGS = "JIGs";
const STR_RESOURCES = "Resource Library";
const STR_PLAYLISTS = "Playlists";

const IMAGE_LOOKUP: {
    [key in Kind]: string;
} = {
    ["jig"]: "jig-section.png",
    ["resource"]: "resources.webp",
    ["playlist"]: "playlist-section.svg",
};

@customElement("home-search-results-section")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    row-gap: 48px;
                    max-width: 1800px;
                    margin: 0 auto;
                    padding: 5px 40px;
                }
                @media (min-width: 1024px) {
                    :host {
                        padding: 5px 60px;
                    }
                }
                :host([kind=resource]) {
                    background-color: var(--green-2);
                }
                .top-line {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .left-side {
                    display: flex;
                    position: relative;
                }
                .left-side img-ui {
                    position: absolute;
                    right: 100%;
                    height: 45px;
                }
                h2 {
                    margin: 0;
                    font-size: 24px;
                    font-weight: 800;
                    color: var(--dark-blue-4);
                }
                .results-count {
                    font-size: .6em;
                    font-weight: 500;
                }
                .results {
                    /* display: flex;
                    flex-wrap: wrap; */
                    display: grid;
                    grid-template-columns: repeat(auto-fill, 280px);
                    /* justify-content: space-between; */
                    justify-content: space-evenly;
                    row-gap: 60px;
                    column-gap: 30px;
                }
                :host([dense]) .results {
                    grid-template-columns: repeat(auto-fill, 216px);
                }
                .results ::slotted(*) {
                    margin: 0 auto;
                }
                .load-more {
                    display: grid;
                    place-content: center;
                }
                .load-more ::slotted(*) {
                    margin-bottom: 40px;
                }

                :host([strip]) {
                    max-width: none;
                    margin: 0;
                    padding: 0;
                    gap: 0;
                }
                :host([strip]) .results {
                    grid-template-columns: none;
                    grid-auto-flow: column;
                    justify-content: start;
                    gap: 24px;
                    overflow-x: auto;
                    padding: 120px 24px 24px;
                    scrollbar-width: thin;
                    scrollbar-color: transparent transparent;
                }
                :host([strip]) .results:hover {
                    scrollbar-color: var(--light-gray-1) transparent;
                }
                .return-to-start,
                ::slotted(button[slot=pagination]) {
                    display: none;
                }
                @media (max-width: 768px) {
                    :host([mobileRow]) {
                        min-width: 0;
                        grid-template-columns: minmax(0, 1fr);
                        padding: 5px 0;
                        row-gap: calc(8px * var(--mobile-result-scale));
                        --mobile-result-width: min(248px, 76vw);
                        --mobile-result-height: 260px;
                        --mobile-result-scale: .75;
                    }
                    :host([mobileRow]) .top-line {
                        padding-inline: 16px;
                    }
                    :host([mobileRow]) .left-side {
                        align-items: center;
                        gap: 6px;
                    }
                    :host([mobileRow]) .left-side img-ui {
                        position: static;
                    }
                    :host([mobileRow]) .return-to-start {
                        display: grid;
                        place-items: center;
                        flex: 0 0 44px;
                        height: 44px;
                        padding: 0;
                        border: 0;
                        background: transparent;
                        color: var(--dark-blue-4);
                        font-size: 20px;
                        cursor: pointer;
                        transition: opacity 180ms ease, visibility 180ms;
                    }
                    :host([mobileRow]) .return-to-start:disabled {
                        opacity: 0;
                        visibility: hidden;
                    }
                    :host([mobileRow]) .results {
                        grid-template-columns: none;
                        grid-auto-flow: column;
                        grid-auto-columns: max-content;
                        justify-content: start;
                        gap: 12px;
                        overflow-x: auto;
                        padding: calc(64px * var(--mobile-result-scale)) 16px 12px;
                        scroll-padding-inline: 16px;
                        scroll-snap-type: x proximity;
                        scrollbar-color: var(--light-gray-1) transparent;
                    }
                    :host([strip]) .results {
                        padding-top: 100px;
                    }
                    :host([mobileRow]) .results ::slotted(*) {
                        scroll-snap-align: start;
                    }
                    :host([mobileRow]) .results ::slotted(home-search-result) {
                        zoom: var(--mobile-result-scale);
                    }
                    :host([mobileRow]) .load-more {
                        display: none;
                    }
                    :host([mobileRow]) ::slotted(button[slot=pagination]) {
                        display: grid;
                        place-content: center;
                        place-items: center;
                        gap: 8px;
                        cursor: pointer;
                        scroll-snap-align: end;
                        box-sizing: border-box;
                        width: calc(var(--mobile-result-width) * var(--mobile-result-scale));
                        height: calc(var(--mobile-result-height) * var(--mobile-result-scale));
                        padding: 0;
                        border: 2px dashed var(--light-gray-2);
                        border-radius: 15px;
                        background: transparent;
                        font: inherit;
                        color: var(--dark-blue-4);
                    }
                    :host([mobileRow]) ::slotted(button[slot=pagination]:disabled) {
                        opacity: .6;
                        cursor: default;
                    }
                }
            `,
        ];
    }

    @property({ reflect: true })
    kind: Kind = "jig";

    @property({ type: Number })
    resultsCount: number = 0;

    @property({ type: Boolean, reflect: true })
    dense: boolean = false;

    @property({ type: Boolean, reflect: true })
    mobileRow = false;

    @property({ type: Boolean, reflect: true })
    strip = false;

    @query(".results")
    private results!: HTMLElement;

    @query("slot[name=results]")
    private cards!: HTMLSlotElement;

    @state()
    private scrolled = false;

    private beforeLoad?: number;

    private onScroll() {
        if (this.mobileRow && !this.strip) {
            this.scrolled = this.results.scrollLeft > 0;
        }
    }

    private returnToStart() {
        this.results.scrollTo({ left: 0, behavior: "smooth" });
    }

    private scrollToCard(card: Element) {
        const distance = card.getBoundingClientRect().left - this.results.getBoundingClientRect().left;
        const inset = parseFloat(getComputedStyle(this.results).paddingLeft);
        this.results.scrollBy({ left: distance - inset });
    }

    private rememberPage() {
        if (this.mobileRow && window.matchMedia("(max-width: 768px)").matches) {
            this.beforeLoad = this.cards.assignedElements().length;
        }
    }

    private cardsChanged() {
        if (this.beforeLoad !== undefined) {
            const firstNew = this.cards.assignedElements()[this.beforeLoad];
            if (firstNew) {
                this.beforeLoad = undefined;
                this.scrollToCard(firstNew);
            }
        }
    }

    render() {
        return html`
            ${this.strip ? html`<slot name="heading"></slot>` : html`<div class="top-line">
                <div class="left-side">
                    <img-ui
                        path="entry/home/search-results/${IMAGE_LOOKUP[this.kind]}"
                    ></img-ui>
                    <h2>
                        ${
                            this.kind === "jig" ? STR_JIGS
                                : this.kind === "resource" ? STR_RESOURCES
                                : STR_PLAYLISTS
                        }
                        <span class="results-count">
                            (${this.resultsCount})
                        </span
                        >
                    </h2>
                </div>
                <slot name="sort"></slot>
                ${this.mobileRow ? html`
                    <button
                        class="return-to-start"
                        type="button"
                        aria-label="Return to start of results"
                        ?disabled=${!this.scrolled}
                        @click=${this.returnToStart}
                    >
                        <fa-icon icon="fa-solid fa-arrow-left-to-line" aria-hidden="true"></fa-icon>
                    </button>
                ` : ""}
            </div>`}
            <div class="results" @scroll=${this.onScroll}>
                <slot name="results" @slotchange=${this.cardsChanged}></slot>
                <slot name="pagination" @click=${this.rememberPage}></slot>
            </div>
            ${this.strip ? "" : html`<div class="load-more"><slot name="load-more"></slot></div>`}
        `;
    }
}
