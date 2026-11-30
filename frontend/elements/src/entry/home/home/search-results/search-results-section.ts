import { LitElement, html, css, customElement, property, internalProperty, query } from "lit-element";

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
                .advance {
                    display: none;
                }
                @media (max-width: 768px) {
                    :host([mobileRow]) {
                        min-width: 0;
                        grid-template-columns: minmax(0, 1fr);
                        padding: 5px 0;
                        row-gap: 8px;
                        --mobile-result-width: min(248px, 76vw);
                        --mobile-result-height: 260px;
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
                    :host([mobileRow]) .results {
                        grid-template-columns: none;
                        grid-auto-flow: column;
                        grid-auto-columns: var(--mobile-result-width);
                        justify-content: start;
                        gap: 12px;
                        overflow-x: auto;
                        padding: 80px 16px 12px;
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
                    :host([mobileRow]) .advance {
                        display: block;
                        justify-self: center;
                    }
                    :host([mobileRow]) .advance,
                    :host([mobileRow]) .load-more ::slotted(*) {
                        margin-bottom: 16px;
                    }
                    :host([mobileRow]) .load-more.scrollable-row {
                        min-height: 48px;
                    }
                    :host([mobileRow]) .advance[hidden],
                    :host([mobileRow]) .load-more.behind-cards {
                        display: none;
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

    @internalProperty()
    private canAdvance = false;

    @internalProperty()
    private hasOverflow = false;

    @query(".results")
    private results!: HTMLElement;

    @query("slot[name=results]")
    private cards!: HTMLSlotElement;

    private observer?: ResizeObserver;
    private beforeLoad?: number;

    connectedCallback() {
        super.connectedCallback();
        this.updateComplete.then(() => {
            if (!this.isConnected || !this.mobileRow || this.observer) return;
            this.observer = new ResizeObserver(() => this.updateOverflow());
            this.observer.observe(this.results);
            this.updateOverflow();
        });
    }

    disconnectedCallback() {
        this.observer?.disconnect();
        this.observer = undefined;
        super.disconnectedCallback();
    }

    private updateOverflow() {
        if (!this.mobileRow) return;
        const { scrollLeft, clientWidth, scrollWidth } = this.results;
        this.hasOverflow = clientWidth < scrollWidth;
        this.canAdvance = Math.ceil(scrollLeft + clientWidth) < scrollWidth;
    }

    private advance() {
        const right = this.results.getBoundingClientRect().right;
        const next = this.cards.assignedElements().find(card => card.getBoundingClientRect().right > right);
        if (next) this.scrollToCard(next);
        else this.results.scrollLeft = this.results.scrollWidth;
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
        this.updateOverflow();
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
            </div>`}
            <div class="results" @scroll=${this.updateOverflow}>
                <slot name="results" @slotchange=${this.cardsChanged}></slot>
            </div>
            ${this.mobileRow ? html`
                <button-rect class="advance" color="blue" kind="filled" ?hidden=${!this.canAdvance}
                    @click=${this.advance}>See more <span aria-hidden="true">→</span></button-rect>
            ` : ""}
            <div class="load-more ${this.hasOverflow ? "scrollable-row" : ""} ${this.canAdvance ? "behind-cards" : ""}" @click=${this.rememberPage}>
                <slot name="load-more"></slot>
            </div>
        `;
    }
}
