import { LitElement, html, css, customElement, property } from "lit-element";

/** "Trace the letter A" banner at the top of the stage. */
@customElement("tracing-banner")
export class TracingBanner extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: inline-block;
                    padding: 10rem 32rem;
                    border-radius: 36rem;
                    background: #ffffff;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    font-family: Poppins, sans-serif;
                    font-size: 34rem;
                    font-weight: 700;
                    color: var(--dark-blue-8, #192150);
                }
            `,
        ];
    }

    render() {
        return html`<span dir="auto"><slot></slot></span>`;
    }
}

/** "Best score 88%" chip shown when trying again. */
@customElement("tracing-best-chip")
export class TracingBestChip extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: inline-flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 8rem 22rem;
                    border-radius: 22rem;
                    background: #fff6dd;
                    border: 2rem solid #f5ba2b;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                }
                .best {
                    font-size: 22rem;
                    font-weight: 700;
                }
                .beat {
                    font-size: 16rem;
                }
            `,
        ];
    }

    @property()
    best: string = "";

    @property()
    beat: string = "";

    render() {
        return html`<span class="best">${this.best}</span><span class="beat">${this.beat}</span>`;
    }
}

/** "Well done!" shown briefly when the score card is off. */
@customElement("tracing-well-done")
export class TracingWellDone extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 10;
                    pointer-events: none;
                }
                span {
                    padding: 24rem 56rem;
                    border-radius: 48rem;
                    background: #ffffff;
                    box-shadow: 0 6px 18px 0 rgba(0, 0, 0, 0.2);
                    font-family: Poppins, sans-serif;
                    font-size: 56rem;
                    font-weight: 800;
                    color: #1f9d55;
                }
            `,
        ];
    }

    render() {
        return html`<span role="status"><slot></slot></span>`;
    }
}

/**
 * The player's stage layout: banner on top, cursor picker on the left, the board in the
 * middle, color picker on the right, counter and buttons under the board.
 */
@customElement("tracing-play-layout")
export class TracingPlayLayout extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: grid;
                    grid-template-columns: 1fr auto 1fr;
                    grid-template-rows: auto 1fr auto;
                    align-items: center;
                    justify-items: center;
                    padding: 24rem 48rem;
                    box-sizing: border-box;
                }
                .banner {
                    grid-column: 1 / span 3;
                    grid-row: 1;
                    display: flex;
                    gap: 24rem;
                    align-items: center;
                }
                .left {
                    grid-column: 1;
                    grid-row: 2;
                    justify-self: end;
                    margin-right: 48rem;
                }
                .board {
                    grid-column: 2;
                    grid-row: 2;
                    position: relative;
                }
                .right {
                    grid-column: 3;
                    grid-row: 2;
                    justify-self: start;
                    margin-left: 48rem;
                }
                .bottom {
                    grid-column: 1 / span 3;
                    grid-row: 3;
                    display: flex;
                    gap: 24rem;
                    align-items: center;
                }
            `,
        ];
    }

    render() {
        return html`
            <div class="banner"><slot name="banner"></slot></div>
            <div class="left"><slot name="left"></slot></div>
            <div class="board"><slot name="board"></slot></div>
            <div class="right"><slot name="right"></slot></div>
            <div class="bottom"><slot name="bottom"></slot></div>
            <slot name="overlay"></slot>
        `;
    }
}
