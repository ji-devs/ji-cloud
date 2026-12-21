import { LitElement, html, css, customElement } from "lit-element";

/**
 * "AI copies of this image" on the Summary: the active AI-edit sessions from this image and the
 * images saved from them. Rust fills `sessions` and `saved` with rows, and leaves the element
 * out when both are empty.
 */
@customElement("image-ai-edit-copies")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    margin-top: 20px;
                }
                header {
                    font-size: 16px;
                    font-weight: 500;
                    line-height: 1.25;
                    color: #5590fc;
                    margin-bottom: 10px;
                }
                .group + .group {
                    margin-top: 14px;
                }
                .rows {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                ::slotted(*) {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }
            `,
        ];
    }

    render() {
        return html`
            <header>AI copies of this image</header>
            <card-blue>
                <div class="group">
                    <div class="rows"><slot name="sessions"></slot></div>
                </div>
                <div class="group">
                    <div class="rows"><slot name="saved"></slot></div>
                </div>
            </card-blue>
        `;
    }
}
