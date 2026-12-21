import {
    LitElement,
    html,
    css,
    customElement,
    property,
    query,
} from "lit-element";
import { nothing } from "lit-html";

@customElement("input-wrapper")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    --border-color: var(--light-blue-5);
                    --background-color: var(--white);
                }
                :host([error]) .inner-wrapper {
                    --border-color: var(--red-alert);
                    --background-color: var(--light-red-alert);
                }
                .outer-wrapper {
                    grid-row: 1;
                    grid-column: 1;
                    height: 100%;
                    display: grid;
                    grid-template-rows: auto 1fr auto;
                }
                ::slotted(hebrew-buttons) {
                    grid-row: 1;
                    grid-column: 1;
                    align-self: flex-start;
                    display: flex;
                    justify-content: flex-end;
                    transform: translateY(-100%);
                }
                .inner-wrapper {
                    border: solid 1px var(--border-color);
                    border-radius: 14px;
                    padding: 0px 16px;
                    display: grid;
                    grid-template-columns: 1fr min-content;
                    grid-template-rows: min-content 1fr;
                    grid-template-areas: "label" "field";
                    column-gap: 2px;
                    font-size: 14px;
                    line-height: 1.2;
                    background-color: var(--background-color);
                    grid-row: 2;
                }
                :host([pad]) .inner-wrapper {
                    padding: 6px 12px;
                }
                .inner-wrapper:focus-within,
                :host([focus-within]) .inner-wrapper {
                    border-color: var(--dark-blue-3);
                    border-width: 2px;
                    /* removing one pixel to account for thicker border */
                    padding: 0px 15px;
                }
                :host([focus-within][pad]) .inner-wrapper {
                    padding: 7px 15px;
                }
                .label {
                    grid-column: 1;
                    grid-row: 1;
                    color: var(--main-blue);
                    font-weight: 500;
                    grid-area: label;
                }
                .label:focus-within,
                :host([focus-within]) .label {
                    color: var(--dark-blue-3);
                }
                .label-with-tag {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    column-gap: 8px;
                }
                .tag {
                    flex-shrink: 0;
                    font-size: 11px;
                    font-weight: 500;
                    line-height: 1.4;
                    padding: 1px 8px;
                    border-radius: 6px;
                    background-color: #e3e6ee;
                    color: #6b7590;
                    white-space: nowrap;
                }
                ::slotted([slot="icon"]) {
                    grid-column: 2;
                    grid-row: 1 / span 2;
                    width: 24px;
                    display: flex;
                }
                ::slotted(:not([slot])) {
                    border: 0;
                    padding: 0;
                    font-size: inherit;
                    grid-column: 1;
                    color: var(--dark-gray-6);
                    background-color: transparent;
                    resize: none;
                    font-family: inherit;
                    width: 100%;
                    scrollbar-width: thin;
                    scrollbar-color: #e7f0fe transparent;
                    grid-area: field;
                }
                ::slotted(:not([slot]):focus) {
                    outline: 0;
                }
                ::slotted(:not([slot]))::placeholder {
                    color: var(--light-gray-4);
                }
                ::slotted(:not([slot]))::-webkit-scrollbar-track {
                    background-color: #fff;
                }
                ::slotted(:not([slot]))::-webkit-scrollbar {
                    width: 8px;
                }
                ::slotted(:not([slot]))::-webkit-scrollbar-thumb {
                    border-radius: 4px;
                    background-color: #e7f0fe;
                }
                .hint {
                    font-size: 12px;
                    font-weight: 500;
                    display: block;
                    margin: 0 8px;
                    color: #4a4a4a;
                    grid-row: 3;
                }
                :host([error]) .hint {
                    color: var(--red-alert);
                }
            `,
        ];
    }

    @property()
    label: string = "";

    @property()
    hint?: string;

    /** A small grey tag shown on the right of the label (e.g. "from your brief"). Empty: none. */
    @property()
    tag: string = "";

    @property({ type: Boolean, reflect: true })
    error: boolean = false;

    @property({ type: Boolean, reflect: true })
    pad: boolean = true;

    @query("slot#main-slot")
    private mainSlot!: HTMLSlotElement;

    focus() {
        (this.mainSlot.assignedElements() as any)[0]?.focus?.();
    }

    render() {
        return html`
            <slot name="hebrew-inputs"></slot>
            <div class="outer-wrapper">
                <label class="inner-wrapper" @click="${this.focus}">
                    ${this.label
                        ? this.tag
                            ? html`<span class="label label-with-tag"
                                  ><span>${this.label}</span
                                  ><span class="tag">${this.tag}</span></span
                              >`
                            : html`<span class="label">${this.label}</span>`
                        : nothing}
                    <slot id="main-slot"></slot>
                    <slot name="icon"></slot>
                </label>
                <span class="hint">${this.hint}</span>
            </div>
        `;
    }
}
