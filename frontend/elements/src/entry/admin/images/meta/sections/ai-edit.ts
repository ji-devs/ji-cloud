import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";

/**
 * "Edit a copy with AI": the workspace layout. The image, its toolbar and the variations row on
 * the left, the chat on the right, a banner above and a footer below. Rust fills the slots.
 */
@customElement("image-meta-section-ai-edit")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) 420px;
                    grid-template-rows: auto 1fr auto;
                    gap: 16px 24px;
                }
                .banner {
                    grid-column: 1 / -1;
                    background-color: #e3f7e8;
                    border: solid 1px #8fd3a4;
                    color: #1d5b31;
                    border-radius: 10px;
                    padding: 10px 16px;
                    font-size: 15px;
                    line-height: 1.4;
                }
                .left {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                    min-width: 0;
                }
                .toolbar {
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 16px;
                }
                .variations-title {
                    font-size: 16px;
                    font-weight: 500;
                    color: var(--main-blue);
                }
                .variations {
                    display: flex;
                    gap: 12px;
                    overflow-x: auto;
                    padding-bottom: 6px;
                }
                .right {
                    display: flex;
                    flex-direction: column;
                    min-height: 0;
                    border: solid 1px var(--light-blue-4, #c7d3db);
                    border-radius: 10px;
                    background-color: #ffffff;
                    height: 680px;
                }
                .footer {
                    grid-column: 1 / -1;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    border-top: solid 1px #e5e7ef;
                    padding-top: 16px;
                }
                .footer .actions {
                    display: flex;
                    align-items: center;
                    gap: 24px;
                }
                .status {
                    color: var(--dark-gray-6, #383838);
                }
            `,
        ];
    }

    @property()
    imageName: string = "";

    render() {
        return html`
            <div class="banner">
                You're editing a <b>copy</b> of
                '${this.imageName}'. The original image, and any jig that uses
                it, is never changed.
            </div>
            <div class="left">
                <div class="toolbar"><slot name="toolbar"></slot></div>
                <slot name="preview"></slot>
                <div class="variations-title">Variations</div>
                <div class="variations"><slot name="variations"></slot></div>
            </div>
            <div class="right"><slot name="chat"></slot></div>
            <div class="footer">
                <div class="status"><slot name="status"></slot></div>
                <div class="actions"><slot name="footer-actions"></slot></div>
            </div>
            <slot name="modal"></slot>
            ${nothing}
        `;
    }
}
