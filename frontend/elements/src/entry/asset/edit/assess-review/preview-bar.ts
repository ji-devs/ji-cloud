import { LitElement, html, css, customElement } from "lit-element";

const STR_RESHUFFLED = "Questions are reshuffled every play";
const STR_CHANGE_LOOK = "Change look";
const STR_PUBLISH = "Looks good — Publish";

/**
 * AR9: a bar under the preview of an Assess & Review JIG (the `player-popup`, which keeps
 * its own close button; the editor makes room for the bar). Events: `change-look`, `publish`.
 */
@customElement("ai-preview-bar")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: fixed;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    height: 64px;
                    z-index: 10000;
                    box-sizing: border-box;
                    padding: 0 16px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    background-color: #ececec;
                    font-family: Poppins, sans-serif;
                }
                .start {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                .pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 14px;
                    border-radius: 999px;
                    background-color: #192150;
                    color: #ffffff;
                    font-size: 13px;
                    font-weight: 500;
                }
                button {
                    font-family: inherit;
                    cursor: pointer;
                    border-radius: 999px;
                    font-weight: 600;
                }
                .change-look {
                    padding: 6px 16px;
                    border: 1px solid #192150;
                    background-color: #ffffff;
                    color: #192150;
                    font-size: 13px;
                }
                .publish {
                    padding: 10px 24px;
                    border: 0;
                    background-color: #fd6b71;
                    color: #ffffff;
                    font-size: 15px;
                }
                .publish:hover {
                    background-color: #e94f56;
                }
            `,
        ];
    }

    private emit(name: string) {
        this.dispatchEvent(new CustomEvent(name));
    }

    render() {
        return html`
            <div class="start">
                <span class="pill"><span aria-hidden="true">⤨</span>${STR_RESHUFFLED}</span>
                <button type="button" class="change-look" @click=${() => this.emit("change-look")}>
                    ${STR_CHANGE_LOOK}
                </button>
            </div>
            <button type="button" class="publish" @click=${() => this.emit("publish")}>
                ${STR_PUBLISH}
            </button>
        `;
    }
}
