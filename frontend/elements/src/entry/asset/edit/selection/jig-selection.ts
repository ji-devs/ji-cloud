import { LitElement, html, css, customElement } from "lit-element";
import "@elements/core/images/ui";
import "@elements/entry/asset/_common/bg";

const STR_TITLE_1 = "Add an Activity";
const STR_TITLE_2 = "Create your own digital learning path";
const STR_TITLE_3 = "Drag activities to your JIG";

@customElement("asset-edit-jig-selection")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    height: 100dvh;
                    overflow-y: auto;
                    padding: 36px 30px;
                    box-sizing: border-box;
                }
                .header {
                    display: flex;
                    justify-content: space-between;
                }
                .actions {
                    display: flex;
                    align-items: flex-start;
                    gap: 16px;
                }
                .title1 {
                    font-size: 32px;
                    font-weight: 900;
                    font-stretch: normal;
                    font-style: normal;
                    line-height: 1.25;
                    letter-spacing: normal;
                    text-align: left;
                    color: var(--dark-blue-4);
                    margin-bottom: 8px;
                }
                .title2 {
                    margin-bottom: 4px;
                    font-size: 24px;
                    font-weight: normal;
                    font-stretch: normal;
                    font-style: normal;
                    line-height: 1;
                    letter-spacing: normal;
                    text-align: left;
                    color: var(--dark-gray-6);
                }
                .title3 {
                    margin-top: 8px;
                    font-size: 16px;
                    font-weight: normal;
                    font-stretch: normal;
                    font-style: normal;
                    line-height: 1.25;
                    letter-spacing: normal;
                    text-align: left;
                    color: #4a4a4a;
                }

                .modules {
                    margin-top: 56px;
                    display: grid;
                    grid-template-columns: repeat(auto-fill, 188px);
                    gap: 38px;
                }

                ::slotted([slot=dragged]) {
                    position: fixed;
                    top: 0;
                    left: 0;
                    z-index: 1;
                    cursor: grabbing;
                    max-width: 110px;
                    max-height: 110px;
                    /* for elementFromPoint not to return the dragged element */
                    pointer-events: none;
                }
            `,
        ];
    }

    render() {
        return html`
            <div class="header">
                <div class="title">
                    <div class="title1">${STR_TITLE_1}</div>
                    <div class="title2">${STR_TITLE_2}</div>
                    <div class="title3">${STR_TITLE_3}</div>
                </div>
                <div class="actions">
                    <slot name="ai-creator"></slot>
                    <slot name="help"></slot>
                </div>
            </div>
            <div class="modules">
                <slot name="modules"> </slot>
            </div>
            <slot name="dragged"></slot>
        `;
    }
}
