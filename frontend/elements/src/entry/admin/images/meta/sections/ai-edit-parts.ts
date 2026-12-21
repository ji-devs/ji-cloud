import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { classMap } from "lit-html/directives/class-map";
import { svg } from "lit-html";

/** The assistant's mark: a four-point spark */
const SPARK = svg`<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.5 4.6 2.4 7.1 7 8.6-4.6 1.5-6.5 4-7 8.4-.5-4.4-2.4-6.9-7-8.4 4.6-1.5 6.5-4 7-8.6z"/><path d="M19 15c.2 1.6.9 2.5 2.5 3-1.6.5-2.3 1.4-2.5 3-.2-1.6-.9-2.5-2.5-3 1.6-.5 2.3-1.4 2.5-3z" opacity=".7"/></svg>`;

/**
 * One variation in the "Variations" row: a thumbnail on a checkerboard, its label, a lock for
 * Source, and a slot for its "⋯" menu. Clicking the menu doesn't click the tile.
 */
@customElement("image-ai-edit-variation")
export class Variation extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    flex: 0 0 auto;
                    cursor: pointer;
                }
                .tile {
                    width: 116px;
                    border: solid 2px transparent;
                    border-radius: 10px;
                    padding: 4px;
                    background-color: #f7f8fa;
                }
                .tile.current {
                    border-color: var(--main-blue);
                    background-color: #edf2ff;
                }
                .tile.compare {
                    border-style: dashed;
                    border-color: var(--main-blue);
                }
                .thumb {
                    height: 80px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 6px;
                    background-color: #fff;
                    background-image: linear-gradient(45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(-45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #e5e7ef 75%),
                        linear-gradient(-45deg, transparent 75%, #e5e7ef 75%);
                    background-size: 12px 12px;
                    background-position: 0 0, 0 6px, 6px -6px, -6px 0px;
                    overflow: hidden;
                }
                img {
                    max-width: 100%;
                    max-height: 80px;
                    display: block;
                }
                .meta {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-top: 4px;
                    min-height: 24px;
                    font-size: 14px;
                }
                .label {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                }
                .saved {
                    font-size: 11px;
                    color: #1d5b31;
                }
            `,
        ];
    }

    @property()
    src: string = "";

    @property()
    label: string = "";

    @property({ type: Boolean })
    current: boolean = false;

    @property({ type: Boolean })
    compare: boolean = false;

    @property({ type: Boolean })
    locked: boolean = false;

    @property({ type: Boolean })
    saved: boolean = false;

    render() {
        return html`
            <div
                class=${classMap({
                    tile: true,
                    current: this.current,
                    compare: this.compare,
                })}
            >
                <div class="thumb">
                    <img
                        src=${this.src}
                        draggable="false"
                        @error=${() =>
                            this.dispatchEvent(new CustomEvent("image-error", {}))}
                    />
                </div>
                <div class="meta">
                    <span class="label"
                        >${this.locked ? html`<span title="Read only">🔒</span>` : nothing}
                        ${this.label}
                        ${this.saved ? html`<span class="saved">saved</span>` : nothing}</span
                    >
                    <span @click=${(e: Event) => e.stopPropagation()}
                        ><slot name="menu"></slot
                    ></span>
                </div>
            </div>
        `;
    }
}

/**
 * The chat panel: a header (title and spend), the messages (scrolled to the end when they
 * change), and the composer.
 */
@customElement("image-ai-edit-chat")
export class Chat extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    height: 100%;
                    min-height: 0;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    padding: 14px 16px;
                    border-bottom: solid 1px #e5e7ef;
                }
                .title {
                    font-size: 18px;
                    font-weight: 500;
                }
                .spend {
                    font-size: 14px;
                    color: var(--dark-gray-5, #555);
                }
                .messages {
                    flex: 1;
                    overflow-y: auto;
                    padding: 16px;
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }
                .composer {
                    border-top: solid 1px #e5e7ef;
                    padding: 10px 12px;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                .chips {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                }
                .input {
                    display: flex;
                    gap: 8px;
                    align-items: flex-end;
                }
                ::slotted(textarea) {
                    flex: 1;
                    resize: none;
                    min-height: 44px;
                    max-height: 140px;
                    border: solid 1px var(--light-blue-4, #c7d3db);
                    border-radius: 8px;
                    padding: 8px 10px;
                    font-family: inherit;
                    font-size: 15px;
                }
            `,
        ];
    }

    @property()
    spend: string = "";

    /** Change it to scroll the messages to the end */
    @property({ type: Number })
    scrollKey: number = 0;

    updated() {
        const messages = this.shadowRoot?.querySelector(".messages");
        if (messages) {
            messages.scrollTop = messages.scrollHeight;
        }
    }

    render() {
        return html`
            <header>
                <span class="title">Image assistant</span>
                <span class="spend">${this.spend}</span>
            </header>
            <div class="messages"><slot name="messages"></slot></div>
            <div class="composer">
                <div class="chips"><slot name="chips"></slot></div>
                <div class="input">
                    <slot name="input"></slot>
                    <slot name="send"></slot>
                </div>
            </div>
        `;
    }
}

/**
 * One chat bubble. `kind` is "admin", "assistant" or "error". Slots: the text, result
 * thumbnails, grey call lines, and actions (Try again, Cancel).
 */
@customElement("image-ai-edit-bubble")
export class Bubble extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                }
                :host([kind="admin"]) {
                    justify-content: flex-end;
                }
                .bubble {
                    max-width: 88%;
                    border-radius: 12px;
                    padding: 10px 12px;
                    font-size: 15px;
                    line-height: 1.4;
                    word-break: break-word;
                    background-color: #f1f3f7;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                :host([kind="admin"]) .bubble {
                    background-color: #dbe7ff;
                }
                :host([kind="error"]) .bubble {
                    background-color: #fdecec;
                    color: var(--dark-red-2, #a01a1a);
                }
                .text {
                    white-space: pre-wrap;
                }
                .results {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                }
                ::slotted([slot="results"]) {
                    width: 72px;
                    height: 72px;
                    object-fit: contain;
                    border-radius: 6px;
                    background-color: #fff;
                    cursor: pointer;
                }
                .lines {
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    font-size: 12px;
                    color: #8a8f98;
                    white-space: normal;
                }
                .actions {
                    display: flex;
                    gap: 12px;
                    align-items: center;
                    white-space: normal;
                }
                /* "Thinking": the assistant's mark glows and its spark turns, and three
                   dots rise in turn, so the wait reads as work going on. Still for
                   whoever asks for less motion. */
                .thinking {
                    display: inline-flex;
                    align-items: center;
                    gap: 10px;
                }
                .mark {
                    flex: 0 0 auto;
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    background-color: #ffffff;
                    color: var(--main-blue, #5590fc);
                    animation: ai-edit-glow 1.8s ease-in-out infinite;
                }
                .spark {
                    display: inline-flex;
                    animation: ai-edit-spark 1.8s ease-in-out infinite;
                }
                .label {
                    color: var(--dark-gray-6, #383838);
                }
                .dots {
                    display: inline-flex;
                    gap: 4px;
                    margin-left: 2px;
                }
                .dots > span {
                    width: 5px;
                    height: 5px;
                    border-radius: 50%;
                    background-color: var(--main-blue, #5590fc);
                    animation: ai-edit-dot 1.2s ease-in-out infinite;
                }
                .dots > span:nth-child(2) {
                    animation-delay: 0.15s;
                }
                .dots > span:nth-child(3) {
                    animation-delay: 0.3s;
                }
                @keyframes ai-edit-glow {
                    0%,
                    100% {
                        box-shadow: inset 0 0 0 1.5px #8db4ff, 0 0 0 0 rgba(85, 144, 252, 0);
                    }
                    50% {
                        box-shadow: inset 0 0 0 1.5px #8db4ff, 0 0 0 6px rgba(85, 144, 252, 0.2);
                    }
                }
                @keyframes ai-edit-spark {
                    0%,
                    100% {
                        transform: rotate(0deg) scale(1);
                    }
                    50% {
                        transform: rotate(18deg) scale(1.12);
                    }
                }
                @keyframes ai-edit-dot {
                    0%,
                    60%,
                    100% {
                        transform: translateY(0);
                        opacity: 0.35;
                    }
                    30% {
                        transform: translateY(-4px);
                        opacity: 1;
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .mark,
                    .spark,
                    .dots > span {
                        animation: none;
                    }
                }
            `,
        ];
    }

    @property({ reflect: true })
    kind: "admin" | "assistant" | "error" = "assistant";

    @property({ type: Boolean })
    busy: boolean = false;

    render() {
        return html`
            <div class="bubble">
                ${this.busy
                    ? html`<div class="thinking" role="status">
                          <span class="mark" aria-hidden="true"
                              ><span class="spark">${SPARK}</span></span
                          ><span class="label"><slot></slot></span
                          ><span class="dots" aria-hidden="true"
                              ><span></span><span></span><span></span
                          ></span>
                      </div>`
                    : html`<div class="text"><slot></slot></div>`}
                <div class="results"><slot name="results"></slot></div>
                <div class="lines"><slot name="lines"></slot></div>
                <div class="actions"><slot name="actions"></slot></div>
            </div>
        `;
    }
}

/**
 * "Save copy as a new image": the modal layout. Before -> after thumbnails, a note, the name,
 * the "Copy from the original" checkboxes, a warning, and the actions.
 */
@customElement("image-ai-edit-save")
export class Save extends LitElement {
    static get styles() {
        return [
            css`
                .overlay {
                    position: fixed;
                    inset: 0;
                    background-color: var(--light-blue-3, #e6f0ff);
                    opacity: 0.8;
                    z-index: 300;
                }
                .section {
                    position: fixed;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    z-index: 301;
                    width: 560px;
                    max-height: 92vh;
                    overflow-y: auto;
                    border-radius: 16px;
                    box-shadow: 0 3px 16px 0 rgba(0, 0, 0, 0.16);
                    background-color: #fff;
                    padding: 28px 32px;
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }
                .title {
                    font-size: 26px;
                    font-weight: bold;
                }
                .images {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    justify-content: center;
                }
                .arrow {
                    font-size: 28px;
                    color: var(--main-blue);
                }
                ::slotted([slot="before"]),
                ::slotted([slot="after"]) {
                    width: 180px;
                    height: 130px;
                    object-fit: contain;
                    border-radius: 8px;
                    background-color: #f1f3f7;
                }
                .note {
                    color: var(--dark-gray-6, #383838);
                    font-size: 15px;
                }
                .copy-title {
                    font-weight: 500;
                    color: var(--main-blue);
                }
                .checks {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                .warning {
                    background-color: #fff6e0;
                    border: solid 1px #f2c94c;
                    border-radius: 8px;
                    padding: 8px 12px;
                    font-size: 14px;
                }
                .actions {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-top: 8px;
                }
            `,
        ];
    }

    @property()
    note: string = "";

    @property()
    warning: string = "";

    render() {
        return html`
            <div class="overlay"></div>
            <div class="section">
                <div class="title">Save as a new image</div>
                <div class="images">
                    <slot name="before"></slot>
                    <span class="arrow">→</span>
                    <slot name="after"></slot>
                </div>
                <div class="note">${this.note}</div>
                <slot name="name"></slot>
                <div class="copy-title">Copy from the original</div>
                <div class="checks"><slot name="checks"></slot></div>
                ${this.warning
                    ? html`<div class="warning">${this.warning}</div>`
                    : nothing}
                <div class="actions">
                    <slot name="cancel"></slot>
                    <slot name="save"></slot>
                </div>
            </div>
        `;
    }
}
