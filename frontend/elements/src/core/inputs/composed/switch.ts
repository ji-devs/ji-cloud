import { LitElement, html, css, customElement, property } from "lit-element";
import { ifDefined } from "lit-html/directives/if-defined";

@customElement("input-switch")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: relative;
                }
                /* invisible, but can still be reached with the keyboard */
                input {
                    position: absolute;
                    opacity: 0;
                    margin: 0;
                    pointer-events: none;
                }
                input:focus-visible + label {
                    outline: solid 2px var(--dark-blue-3);
                    outline-offset: 4px;
                    border-radius: 10px;
                }
                label {
                    display: inline-grid;
                    width: 40px;
                    height: 20px;
                    align-items: center;
                    cursor: pointer;
                }
                label .track {
                    grid-row: 1;
                    grid-column: 1;
                    height: 12px;
                    width: 100%;
                    background-color: var(--light-gray-2);
                    border-radius: 6px;
                }
                label .circle {
                    grid-row: 1;
                    grid-column: 1;
                    height: 20px;
                    width: 20px;
                    border-radius: 50%;
                    background-color: var(--light-gray-4);
                    transition: transform 0.3s, background-color 0.3s;
                }
                input:checked + label .circle {
                    transform: translateX(20px);
                    background-color: var(--main-blue);
                }
            `,
        ];
    }

    @property({ type: Boolean })
    enabled: boolean = false;

    @property({ type: Boolean })
    disabled: boolean = false;

    // read out by screen readers
    @property()
    label?: string;

    private toggle() {
        this.enabled = !this.enabled;
        this.dispatchEvent(
            new CustomEvent("custom-toggle", {
                detail: {
                    value: this.enabled,
                },
            })
        );
    }

    render() {
        return html`
            <input
                id="input"
                type="checkbox"
                role="switch"
                aria-label=${ifDefined(this.label)}
                ?disabled="${this.disabled}"
                ?checked="${this.enabled}"
                @change="${this.toggle}"
            />
            <label for="input">
                <span class="track"></span>
                <span class="circle"></span>
            </label>
        `;
    }
}
