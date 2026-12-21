import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";

/**
 * Assess & Review JIGs: the editor sidebar's "Question bank" and "Assess & Review settings"
 * entries. Events: `open-bank`, `open-settings`.
 */
@customElement("ai-review-sidebar-links")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    gap: 6px;
                    padding: 8px 16px;
                    font-family: Poppins, sans-serif;
                }
                button {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    border: 1px solid #d3ddea;
                    border-radius: 12px;
                    background-color: #fff;
                    padding: 10px 12px;
                    font-family: inherit;
                    font-size: 14px;
                    font-weight: 600;
                    color: #192150;
                    cursor: pointer;
                    text-align: left;
                }
                button.on {
                    border-color: #5590fc;
                    background-color: #e7f0fe;
                }
                :host([collapsed]) span.text {
                    display: none;
                }
                .count {
                    margin-left: auto;
                    font-size: 12px;
                    font-weight: 500;
                    color: #6b7590;
                }
            `,
        ];
    }

    /** "bank", "settings" or "" */
    @property({ type: String }) selected: string = "";
    @property({ type: Number }) count: number = 0;
    @property({ type: Boolean, reflect: true }) collapsed: boolean = false;

    render() {
        return html`
            <button class=${this.selected === "bank" ? "on" : ""} title="Question bank"
                @click=${() => this.dispatchEvent(new CustomEvent("open-bank"))}>
                ❓ <span class="text">Question bank</span>
                ${this.count && !this.collapsed ? html`<span class="count">${this.count}</span>` : nothing}
            </button>
            <button class=${this.selected === "settings" ? "on" : ""} title="Assess & Review settings"
                @click=${() => this.dispatchEvent(new CustomEvent("open-settings"))}>
                ⚙ <span class="text">Assess &amp; Review settings</span>
            </button>
        `;
    }
}
