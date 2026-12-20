import { LitElement, html, svg, css, customElement, property } from "lit-element";
import { unsafeSVG } from "lit-html/directives/unsafe-svg";
import { CursorKind, CURSORS, cursorInner } from "../cursors";
import { colorHex, GLITTER_GOLD } from "../types";

const STR_LABEL = "Pick a cursor";
const STR_LOCKED_HINT = "Trace well to unlock!";
const STR_LOCKED = "locked";

export interface CursorOption {
    id: CursorKind;
    locked: boolean;
}

/** Radio group of cursors. Emits `custom-change` with `{value: id}`. */
@customElement("tracing-cursor-picker")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 12rem;
                    font-family: Poppins, sans-serif;
                }
                .title {
                    font-size: 20rem;
                    font-weight: 600;
                    color: var(--dark-blue-8, #192150);
                }
                .group {
                    display: flex;
                    flex-direction: column;
                    gap: 12rem;
                    background: #ffffff;
                    border-radius: 24rem;
                    padding: 14rem;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                }
                button {
                    position: relative;
                    width: 84rem;
                    height: 84rem;
                    border-radius: 18rem;
                    border: 3rem solid transparent;
                    background: #f3f8fe;
                    cursor: pointer;
                    padding: 6rem;
                }
                button[aria-checked="true"] {
                    border-color: var(--main-blue, #5590fc);
                    background: #e2edff;
                }
                button[aria-disabled="true"] {
                    cursor: default;
                }
                button[aria-disabled="true"] svg {
                    opacity: 0.4;
                }
                button:focus-visible {
                    outline: 3rem solid var(--dark-blue-4, #5662a3);
                    outline-offset: 2rem;
                }
                svg {
                    width: 100%;
                    height: 100%;
                }
                .lock {
                    position: absolute;
                    right: -8rem;
                    bottom: -8rem;
                    width: 30rem;
                    height: 30rem;
                    border-radius: 50%;
                    background: var(--dark-blue-8, #192150);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .lock svg {
                    width: 16rem;
                    height: 16rem;
                    opacity: 1 !important;
                }
                .hint {
                    max-width: 150rem;
                    text-align: center;
                    font-size: 16rem;
                    font-weight: 600;
                    color: var(--dark-blue-8, #192150);
                    background: #ffffff;
                    border-radius: 14rem;
                    padding: 6rem 12rem;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                }
            `,
        ];
    }

    @property({ type: Array })
    options: CursorOption[] = [];

    @property()
    value: CursorKind = "pencil";

    /** Pencil color id, so the pencil body matches it */
    @property({ type: Number })
    color: number = 0;

    @property()
    label: string = STR_LABEL;

    @property()
    lockedHint: string = STR_LOCKED_HINT;

    private select(option: CursorOption) {
        if (option.locked) return;
        this.dispatchEvent(new CustomEvent("custom-change", { detail: { value: option.id } }));
    }

    private onKey(evt: KeyboardEvent) {
        const enabled = this.options.filter((o) => !o.locked);
        const index = enabled.findIndex((o) => o.id === this.value);
        let next = -1;
        if (evt.key === "ArrowDown" || evt.key === "ArrowRight") next = (index + 1) % enabled.length;
        if (evt.key === "ArrowUp" || evt.key === "ArrowLeft") next = (index - 1 + enabled.length) % enabled.length;
        if (next >= 0 && enabled[next]) {
            evt.preventDefault();
            this.select(enabled[next]);
            const buttons = this.shadowRoot?.querySelectorAll("button");
            const target = Array.from(buttons || []).find((b) => b.dataset.id === enabled[next].id);
            target?.focus();
        }
    }

    render() {
        const anyLocked = this.options.some((o) => o.locked);
        const color = this.color === GLITTER_GOLD ? "#e0aa1a" : colorHex(this.color);
        return html`
            <div class="group" role="radiogroup" aria-label=${this.label} @keydown=${this.onKey}>
                ${this.options.map((option) => {
                    const art = CURSORS[option.id];
                    const checked = option.id === this.value;
                    const label = option.locked ? `${art.label}, ${STR_LOCKED}` : art.label;
                    return html`
                        <button
                            type="button"
                            role="radio"
                            data-id=${option.id}
                            aria-checked=${checked ? "true" : "false"}
                            aria-disabled=${option.locked ? "true" : "false"}
                            aria-label=${label}
                            title=${option.locked ? this.lockedHint : art.label}
                            tabindex=${checked ? "0" : "-1"}
                            @click=${() => this.select(option)}
                        >
                            <svg viewBox="0 0 96 96" style="color: ${color}">${unsafeSVG(cursorInner(option.id))}</svg>
                            ${option.locked
                                ? html`<span class="lock" aria-hidden="true"
                                      ><svg viewBox="0 0 16 16">${svg`<rect x="3" y="7" width="10" height="8" rx="1.5" fill="#fff"/><path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="#fff" stroke-width="2"/>`}</svg></span
                                  >`
                                : ""}
                        </button>
                    `;
                })}
            </div>
            ${anyLocked ? html`<div class="hint">${this.lockedHint}</div>` : ""}
        `;
    }
}
