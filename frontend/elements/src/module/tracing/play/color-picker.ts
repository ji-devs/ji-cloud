import { LitElement, html, css, customElement, property } from "lit-element";
import { PENCIL_COLORS, GLITTER_GOLD, GOLD_STOPS } from "../types";

const STR_LABEL = "Pick a pencil color";

/** Radio group of pencil colors. Emits `custom-change` with `{value: "<id>"}`. */
@customElement("tracing-color-picker")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                }
                .group {
                    display: flex;
                    flex-direction: column;
                    gap: 14rem;
                    background: #ffffff;
                    border-radius: 24rem;
                    padding: 14rem;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                }
                button {
                    width: 56rem;
                    height: 56rem;
                    border-radius: 50%;
                    border: 4rem solid #ffffff;
                    box-shadow: 0 0 0 2rem #d5e4ff;
                    cursor: pointer;
                    padding: 0;
                }
                button[aria-checked="true"] {
                    box-shadow: 0 0 0 4rem var(--dark-blue-4, #5662a3);
                }
                button:focus-visible {
                    outline: 3rem solid var(--dark-blue-4, #5662a3);
                    outline-offset: 4rem;
                }
            `,
        ];
    }

    @property({ type: Number })
    value: number = 0;

    @property()
    label: string = STR_LABEL;

    private select(id: number) {
        this.dispatchEvent(new CustomEvent("custom-change", { detail: { value: `${id}` } }));
    }

    private onKey(evt: KeyboardEvent) {
        const n = PENCIL_COLORS.length;
        let next = -1;
        if (evt.key === "ArrowDown" || evt.key === "ArrowRight") next = (this.value + 1) % n;
        if (evt.key === "ArrowUp" || evt.key === "ArrowLeft") next = (this.value - 1 + n) % n;
        if (next >= 0) {
            evt.preventDefault();
            this.select(next);
            (this.shadowRoot?.querySelectorAll("button")[next] as HTMLElement | undefined)?.focus();
        }
    }

    render() {
        return html`
            <div class="group" role="radiogroup" aria-label=${this.label} @keydown=${this.onKey}>
                ${PENCIL_COLORS.map((c) => {
                    const checked = c.id === this.value;
                    const background =
                        c.id === GLITTER_GOLD ? `linear-gradient(135deg, ${GOLD_STOPS.join(", ")})` : c.hex;
                    return html`<button
                        type="button"
                        role="radio"
                        aria-checked=${checked ? "true" : "false"}
                        aria-label=${c.label}
                        title=${c.label}
                        tabindex=${checked ? "0" : "-1"}
                        style="background: ${background}"
                        @click=${() => this.select(c.id)}
                    ></button>`;
                })}
            </div>
        `;
    }
}
