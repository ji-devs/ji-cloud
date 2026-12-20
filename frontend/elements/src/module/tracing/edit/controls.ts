import { LitElement, html, css, customElement, property } from "lit-element";
import { emitAction } from "./action";

export interface Option {
    value: string;
    label: string;
}

/**
 * A row of options (sidebar tabs, letter case). `role` is "tablist" or "radiogroup".
 * Emits `tracing-action` `{kind, value}` where `kind` is the `kind` property.
 */
@customElement("tracing-segmented")
export class TracingSegmented extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    gap: 4px;
                    font-family: Poppins, sans-serif;
                }
                button {
                    flex: 1;
                    min-width: 0;
                    padding: 8px 2px;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    border-radius: 12px;
                    background: #ffffff;
                    color: var(--dark-blue-8, #192150);
                    font: inherit;
                    font-weight: 600;
                    font-size: 13px;
                    cursor: pointer;
                    white-space: nowrap;
                }
                :host([role="tablist"]) button {
                    border-radius: 12px 12px 0 0;
                    border-bottom: none;
                    background: #e7f0fe;
                }
                button.on,
                :host([role="tablist"]) button.on {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                button:focus-visible {
                    outline: 2px solid var(--dark-blue-4, #5662a3);
                    outline-offset: 2px;
                }
            `,
        ];
    }

    @property({ type: Array })
    options: Option[] = [];

    @property()
    value: string = "";

    @property()
    kind: string = "";

    render() {
        const tabs = this.getAttribute("role") === "tablist";
        return html`${this.options.map((o) => {
            const on = o.value === this.value;
            return html`<button
                type="button"
                class=${on ? "on" : ""}
                role=${tabs ? "tab" : "radio"}
                aria-selected=${tabs ? (on ? "true" : "false") : ""}
                aria-checked=${tabs ? "" : on ? "true" : "false"}
                @click=${() => emitAction(this, { kind: this.kind, value: o.value })}
            >
                ${o.label}
            </button>`;
        })}`;
    }
}

/** A labeled native select. Emits `tracing-action` `{kind, value}` on change. */
@customElement("tracing-select")
export class TracingSelect extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                }
                label {
                    font-size: 16px;
                    font-weight: 600;
                }
                select {
                    font: inherit;
                    font-size: 15px;
                    padding: 8px 12px;
                    border-radius: 8px;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    background: #ffffff;
                }
            `,
        ];
    }

    @property()
    label: string = "";

    @property({ type: Array })
    options: Option[] = [];

    @property()
    value: string = "";

    @property()
    kind: string = "";

    private onChange(evt: Event) {
        const select = evt.target as HTMLSelectElement;
        emitAction(this, { kind: this.kind, value: select.value });
        // actions in the list are not a selection: show the current value again
        select.value = this.value;
    }

    render() {
        return html`
            <label for="select">${this.label}</label>
            <select id="select" @change=${this.onChange}>
                ${this.options.map((o) => html`<option value=${o.value} .selected=${o.value === this.value}>${o.label}</option>`)}
            </select>
        `;
    }
}

/** A titled group in the editor sidebar. */
@customElement("tracing-sidebar-section")
export class TracingSidebarSection extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                }
                .heading {
                    font-size: 16px;
                    font-weight: 600;
                }
                .heading:empty {
                    display: none;
                }
            `,
        ];
    }

    @property()
    heading: string = "";

    render() {
        return html`<div class="heading">${this.heading}</div>
            <slot></slot>`;
    }
}

/** The editor sidebar's scrolling column. */
@customElement("tracing-sidebar")
export class TracingSidebar extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 18px;
                    padding: 24px;
                    height: 100%;
                    box-sizing: border-box;
                    overflow-y: auto;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                }
            `,
        ];
    }

    render() {
        return html`<slot></slot>`;
    }
}
