import { LitElement, html, css, customElement, property } from "lit-element";
import "@elements/core/icon/fa-icon";
import { imageMode } from "./image-select";

const STR_LABEL: { [key in imageMode]: string } = {
    image: "Generate an image",
    background: "Generate a background",
};
const STR_DESCRIPTION: { [key in imageMode]: string } = {
    image: "Can't find it? Describe it and AI draws it",
    background: "Describe it and AI draws it to fit",
};

@customElement("image-generate-card")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                }
                button {
                    box-sizing: border-box;
                    width: 100%;
                    display: flex;
                    align-items: center;
                    column-gap: 12px;
                    padding: 12px;
                    border: dashed 1.5px var(--dark-blue-1);
                    border-radius: 14px;
                    background-color: var(--white);
                    font-family: inherit;
                    text-align: start;
                    cursor: pointer;
                    transition: background-color 0.2s;
                }
                button:hover {
                    background-color: var(--light-blue-1);
                }
                button:focus-visible {
                    outline: solid 2px var(--dark-blue-3);
                    outline-offset: 2px;
                }
                .icon {
                    flex: none;
                    display: grid;
                    place-content: center;
                    width: 40px;
                    height: 40px;
                    border-radius: 12px;
                    background-color: var(--dark-blue-1);
                    color: var(--white);
                    font-size: 20px;
                }
                .text {
                    display: grid;
                    row-gap: 2px;
                    min-width: 0;
                }
                .label {
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    font-size: 15px;
                    line-height: 1.5;
                    font-weight: 600;
                    color: var(--dark-blue-5);
                }
                .description {
                    font-size: 13px;
                    color: var(--dark-gray-5);
                }
            `,
        ];
    }

    @property()
    mode: imageMode = "image";

    // what the creator searched for, offered as the picture to make
    @property()
    query: string = "";

    render() {
        return html`
            <button type="button">
                <span class="icon">
                    <fa-icon icon="fa-solid fa-sparkles"></fa-icon>
                </span>
                <span class="text">
                    <bdi class="label"
                        >${this.query
                            ? `Generate “${this.query}”`
                            : STR_LABEL[this.mode]}</bdi
                    >
                    <span class="description"
                        >${STR_DESCRIPTION[this.mode]}</span
                    >
                </span>
            </button>
        `;
    }
}
