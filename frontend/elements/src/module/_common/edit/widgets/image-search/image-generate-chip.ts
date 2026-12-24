import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";

export type ChipShape = "" | "square" | "wide" | "tall";

@customElement("image-generate-chip")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                button {
                    box-sizing: border-box;
                    width: 100%;
                    min-height: 40px;
                    padding: 0 14px;
                    border: solid 1.5px var(--light-blue-4);
                    border-radius: 20px;
                    background-color: var(--white);
                    color: var(--dark-gray-6);
                    font-family: inherit;
                    font-size: 14px;
                    cursor: pointer;
                    transition: background-color 0.2s, color 0.2s;
                }
                button:hover {
                    border-color: var(--dark-blue-1);
                }
                button:focus-visible {
                    outline: solid 2px var(--dark-blue-3);
                    outline-offset: 2px;
                }
                button[aria-pressed="true"] {
                    border-color: var(--dark-blue-2);
                    background-color: var(--dark-blue-2);
                    color: var(--white);
                }
                .with-shape {
                    display: grid;
                    grid-template-rows: 24px auto;
                    place-items: center;
                    row-gap: 4px;
                    padding: 8px;
                    border-radius: 12px;
                }
                .shape {
                    box-sizing: border-box;
                    border: solid 2px currentColor;
                    border-radius: 3px;
                }
                .square {
                    width: 20px;
                    height: 20px;
                }
                .wide {
                    width: 28px;
                    height: 16px;
                }
                .tall {
                    width: 16px;
                    height: 22px;
                }
            `,
        ];
    }

    @property()
    label: string = "";

    @property()
    shape: ChipShape = "";

    @property({ type: Boolean })
    selected: boolean = false;

    render() {
        return html`
            <button
                type="button"
                class=${this.shape ? "with-shape" : ""}
                aria-pressed=${this.selected ? "true" : "false"}
            >
                ${this.shape
                    ? html`<span class="shape ${this.shape}"></span>`
                    : nothing}
                <span>${this.label}</span>
            </button>
        `;
    }
}
