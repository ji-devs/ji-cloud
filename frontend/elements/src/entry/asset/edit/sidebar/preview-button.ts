import { LitElement, html, css, customElement, property } from "lit-element";

const STR_PREVIEW_JIG_LABEL = "Preview ";

@customElement("jig-edit-sidebar-preview-button")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                button {
                    cursor: pointer;
                    display: flex;
                    column-gap: 10px;
                    align-items: center;
                    padding: 8px 18px;
                    border: 0;
                    border-radius: 999px;
                    background-color: var(--main-blue);
                    font-family: inherit;
                    font-size: 16px;
                    font-weight: 600;
                    white-space: nowrap;
                    color: #fff;
                    transition: background-color 0.15s;
                }
                button:hover {
                    background-color: var(--dark-blue-4);
                }
                button:focus-visible {
                    outline: 2px solid var(--main-blue);
                    outline-offset: 2px;
                }
                svg {
                    width: 14px;
                    height: 14px;
                    flex: none;
                }
            `,
        ];
    }

    @property()
    assetDisplayName: string = "";

    render() {
        return html`
            <button type="button">
                <svg viewBox="0 0 14 14" aria-hidden="true"><path fill="currentColor" d="M2 0.5l11 6.5-11 6.5z" /></svg>
                <span>${STR_PREVIEW_JIG_LABEL}${this.assetDisplayName}</span>
            </button>
        `;
    }
}
