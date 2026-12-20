import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { bulbIcon, fontStyles, loadHebrewFont, speakerIcon } from "../shared";

/**
 * The player stage (1920 × 1080 rem): instruction banner, grid, side panel, the toast and tip
 * column, round buttons bottom-left, Finish / Check bottom-right and the timer chip top-right.
 * `rtl` mirrors the whole stage for Hebrew.
 */
@customElement("wp-play-layout")
export class PlayLayout extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: block;
                    background: var(--wp-stage-bg, transparent);
                }
                .banner {
                    position: absolute;
                    top: 37rem;
                    left: 0;
                    right: 0;
                    display: flex;
                    justify-content: center;
                    pointer-events: none;
                }
                .timer {
                    position: absolute;
                    top: 44rem;
                    inset-inline-end: 53rem;
                }
                .main {
                    position: absolute;
                    top: 200rem;
                    inset-inline-start: 150rem;
                    display: flex;
                    align-items: flex-start;
                    gap: 64rem;
                }
                :host([game="crossword"]) .main {
                    top: 200rem;
                    inset-inline-start: 93rem;
                    gap: 53rem;
                }
                .aside {
                    display: flex;
                    flex-direction: column;
                    gap: 40rem;
                    width: 260rem;
                    padding-top: 53rem;
                }
                :host([game="crossword"]) .aside {
                    position: absolute;
                    width: auto;
                    /* below the grid, which starts 200rem down the stage */
                    inset-inline-start: 300rem;
                    top: 680rem;
                    padding: 0;
                }
                .bottom-start {
                    position: absolute;
                    inset-inline-start: 53rem;
                    bottom: 43rem;
                    display: flex;
                    gap: 16rem;
                }
                .bottom-end {
                    position: absolute;
                    inset-inline-end: 53rem;
                    bottom: 43rem;
                    display: flex;
                    gap: 16rem;
                }
                .status {
                    position: absolute;
                    width: 1px;
                    height: 1px;
                    overflow: hidden;
                    clip: rect(0 0 0 0);
                }
            `,
        ];
    }

    @property({ reflect: true })
    game: "word-search" | "crossword" = "word-search";

    @property({ type: Boolean, reflect: true })
    rtl: boolean = false;

    /** Announced to screen readers (found words, results) */
    @property()
    status: string = "";

    render() {
        return html`
            <div class="banner"><slot name="banner"></slot></div>
            <div class="timer"><slot name="timer"></slot></div>
            <div class="main">
                <div class="grid"><slot name="grid"></slot></div>
                <div class="panel"><slot name="panel"></slot></div>
                <div class="aside"><slot name="aside"></slot></div>
            </div>
            <div class="bottom-start"><slot name="bottom-start"></slot></div>
            <div class="bottom-end"><slot name="bottom-end"></slot></div>
            <div class="status" role="status" aria-live="polite">${this.status}</div>
            <slot name="overlay"></slot>
        `;
    }

    connectedCallback() {
        super.connectedCallback();
        this.setAttribute("dir", this.rtl ? "rtl" : "ltr");
    }

    updated(changed: Map<string, unknown>) {
        if (changed.has("rtl")) {
            this.setAttribute("dir", this.rtl ? "rtl" : "ltr");
            if (this.rtl) {
                this.setAttribute("lang", "he");
                loadHebrewFont();
            }
            else this.removeAttribute("lang");
        }
    }
}

/** The navy instruction banner. */
@customElement("wp-banner")
export class Banner extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-block;
                    padding: 27rem 53rem;
                    border-radius: 43rem;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    background: #192150;
                    font-size: 40rem;
                    font-weight: 700;
                    letter-spacing: -0.4rem;
                    color: #fd9087;
                    text-align: center;
                    max-width: 1500rem;
                }
            `,
        ];
    }

    render() {
        return html`<span dir="auto"><slot></slot></span>`;
    }
}

/** The `mm:ss` timer chip. */
@customElement("wp-timer-chip")
export class TimerChip extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-flex;
                    align-items: center;
                    gap: 10rem;
                    padding: 10rem 24rem;
                    border-radius: 30rem;
                    background: white;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                    font-size: 30rem;
                    font-weight: 700;
                    color: #192150;
                    font-variant-numeric: tabular-nums;
                }
                :host([low]) {
                    color: #c2410c;
                }
            `,
        ];
    }

    @property()
    time: string = "0:00";

    @property()
    label: string = "Timer";

    @property({ type: Boolean, reflect: true })
    low: boolean = false;

    render() {
        return html`<span role="timer" aria-label=${this.label} dir="ltr">${this.time}</span>`;
    }
}

/** The round blue speaker button (instructions) and the outline Hint button. */
@customElement("wp-round-button")
export class RoundButton extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                button {
                    font-family: inherit;
                    cursor: pointer;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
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
                }
                button.hint {
                    height: 75rem;
                    padding: 0 29rem;
                    border-radius: 37rem;
                    border: 3rem solid #2565d5;
                    background: white;
                    color: #2565d5;
                    font-size: 21rem;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    gap: 11rem;
                }
                button:disabled {
                    opacity: 0.45;
                    cursor: default;
                }
                svg {
                    width: 1.3em;
                    height: 1.3em;
                }
                button.speaker svg {
                    width: 35rem;
                    height: 35rem;
                }
            `,
        ];
    }

    @property()
    kind: "speaker" | "hint" = "speaker";

    @property()
    label: string = "";

    @property({ type: Boolean })
    disabled: boolean = false;

    render() {
        if (this.kind === "hint") {
            return html`<button type="button" class="hint" ?disabled=${this.disabled}>
                ${bulbIcon()}${this.label}
            </button>`;
        }
        return html`<button
            type="button"
            class="speaker"
            aria-label=${this.label}
            ?disabled=${this.disabled}
        >
            ${speakerIcon(26)}
        </button>`;
    }
}

/** Finish (outline) and Check (filled) buttons, bottom-right. */
@customElement("wp-stage-button")
export class StageButton extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                button {
                    height: 64rem;
                    padding: 0 40rem;
                    border-radius: 32rem;
                    font-family: inherit;
                    font-size: 22rem;
                    font-weight: 600;
                    cursor: pointer;
                    border: 3rem solid #2565d5;
                    background: white;
                    color: #2565d5;
                }
                :host([filled]) button {
                    background: #2565d5;
                    color: white;
                }
                button:disabled {
                    opacity: 0.45;
                    cursor: default;
                }
            `,
        ];
    }

    @property({ type: Boolean, reflect: true })
    filled: boolean = false;

    @property({ type: Boolean })
    disabled: boolean = false;

    render() {
        return html`<button type="button" ?disabled=${this.disabled}><slot></slot></button>`;
    }
}

/** "{Word}!" with a speaker in the word's colour; slides in, lasts 2.5 s (set by Rust). */
@customElement("wp-toast")
export class Toast extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: inline-flex;
                    align-items: center;
                    gap: 13rem;
                    background: white;
                    border-radius: 37rem;
                    padding: 13rem 27rem 13rem 16rem;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
                    border: 4rem solid var(--color);
                    animation: slide 0.25s ease-out;
                    align-self: flex-start;
                }
                @keyframes slide {
                    from {
                        transform: translateY(20rem);
                        opacity: 0;
                    }
                }
                .icon {
                    width: 53rem;
                    height: 53rem;
                    border-radius: 50%;
                    background: var(--color);
                    color: white;
                    display: grid;
                    place-content: center;
                }
                .icon svg {
                    width: 29rem;
                    height: 29rem;
                }
                .text {
                    display: flex;
                    flex-direction: column;
                }
                .word {
                    font-size: 29rem;
                    font-weight: 700;
                    color: #192150;
                }
                .sub {
                    font-size: 16rem;
                    color: #606060;
                }
            `,
        ];
    }

    @property()
    word: string = "";

    @property()
    color: string = "#2565d5";

    /** "Playing the word's sound", only when audio plays */
    @property()
    sub: string = "";

    render() {
        this.style.setProperty("--color", this.color);
        return html`
            <span class="icon">${speakerIcon(22, true)}</span>
            <span class="text">
                <span class="word" dir="auto">${this.word}!</span>
                ${this.sub ? html`<span class="sub">${this.sub}</span>` : nothing}
            </span>
        `;
    }
}

/** The first-play tip. */
@customElement("wp-tip")
export class Tip extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: block;
                    background: white;
                    border-radius: 21rem;
                    padding: 16rem 21rem;
                    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.16);
                    font-size: 20rem;
                    line-height: 1.4;
                    font-weight: 600;
                    color: #2040a3;
                }
            `,
        ];
    }

    render() {
        return html`<slot></slot>`;
    }
}

/** "Well done!" shown for 1.5 s when the score card is off. */
@customElement("wp-well-done")
export class WellDone extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    position: absolute;
                    inset: 0;
                    display: grid;
                    place-items: center;
                    z-index: 10;
                    pointer-events: none;
                }
                span {
                    padding: 32rem 75rem;
                    border-radius: 64rem;
                    background: white;
                    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
                    font-size: 75rem;
                    font-weight: 800;
                    color: #2040a3;
                }
            `,
        ];
    }

    render() {
        return html`<span role="status"><slot></slot></span>`;
    }
}
