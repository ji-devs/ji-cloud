import { LitElement, html, css, customElement } from "lit-element";
import "@elements/core/buttons/rectangle";
import "@elements/core/images/ui";

const STR_TITLE = "Your JIG is ready!";
const STR_BODY =
    "Open any activity on the left to change its look, or add more of your own, like a video to start with.";
const STR_PREVIEW = "Preview JIG";
const STR_ADD = "Add more activities";

/** The AI Creator made the JIG's modules. Events: `preview`, `add-more`. */
@customElement("ai-creator-ready")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    box-sizing: border-box;
                    display: grid;
                    justify-items: center;
                    gap: 16px;
                    padding: 40px 32px;
                    border-radius: 16px;
                    background-color: var(--white);
                    text-align: center;
                }
                img-ui {
                    height: 120px;
                }
                h1 {
                    margin: 0;
                    font-size: 32px;
                    font-weight: 900;
                    color: var(--dark-blue-4);
                }
                p {
                    margin: 0;
                    max-width: 440px;
                    font-size: 16px;
                    line-height: 1.5;
                    color: var(--dark-gray-6);
                }
                .actions {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: center;
                    gap: 12px;
                    margin-top: 8px;
                }
            `,
        ];
    }

    render() {
        return html`
            <img-ui path="entry/jig/jiggling/yellow/face-small.png" alt=""></img-ui>
            <h1 role="status">${STR_TITLE}</h1>
            <p>${STR_BODY}</p>
            <div class="actions">
                <button-rect color="red" @click=${() => this.dispatchEvent(new CustomEvent("preview"))}>
                    ${STR_PREVIEW}
                </button-rect>
                <button-rect color="blue" kind="outline" @click=${() => this.dispatchEvent(new CustomEvent("add-more"))}>
                    ${STR_ADD}
                </button-rect>
            </div>
        `;
    }
}
