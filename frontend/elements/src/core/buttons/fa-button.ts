import { LitElement, html, css, customElement, property } from "lit-element";
import { ifDefined } from "lit-html/directives/if-defined";

@customElement("fa-button")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    cursor: pointer;
                }
                :host([disabled]) {
                    pointer-events: none;
                }
                button {
                    all: unset;
                }
                button:focus-visible {
                    outline: solid 2px var(--dark-blue-3);
                    outline-offset: 2px;
                    border-radius: 4px;
                }
            `,
        ];
    }

    @property()
    icon: string = "";

    @property({ type: Boolean, reflect: true })
    disabled: boolean = false;

    // read out by screen readers
    @property()
    label?: string;

    render() {
        return html`
            <button
                ?disabled="${this.disabled}"
                aria-label=${ifDefined(this.label)}
            >
                <fa-icon icon=${this.icon}></fa-icon>
            </button>
        `;
    }
}
