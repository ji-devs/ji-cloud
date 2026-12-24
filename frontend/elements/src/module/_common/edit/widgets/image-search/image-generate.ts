import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { imageMode } from "./image-select";

export type GenerateStep = "describe" | "drawing" | "results";

const STR_AI = "AI · Recraft";
const STR_STYLE = "Style";
const STR_SHAPE = "Shape";
const STR_TRANSPARENT = "Transparent background";
const STR_BACKGROUND_SIZE = "Background size · 16:9";
const STR_BACKGROUND_SIZE_HINT = "Same size as all Jigzi backgrounds";
const STR_CHECKED =
    "Descriptions and images are checked for classroom-safe content.";
const STR_PICK = "Pick one to use";

const STR_TITLE: { [key in imageMode]: string } = {
    image: "Generate image",
    background: "Generate background",
};
const STR_DESCRIBE: { [key in imageMode]: string } = {
    image: "Describe your image",
    background: "Describe your background",
};
const STR_TIP: { [key in imageMode]: string } = {
    image: "Tip: say what's in it, the mood and the colors.",
    background: "Tip: keep the middle calm so game pieces stand out.",
};
const STR_TRANSPARENT_HINT: { [key in imageMode]: string } = {
    image: "Best for game pieces and stickers",
    background: "Off: a full scene fills the screen",
};
const STR_DRAWING: { [key in imageMode]: string } = {
    image: "Drawing 4 images. This usually takes 10 to 30 seconds…",
    background: "Drawing 4 backgrounds. This usually takes 10 to 30 seconds…",
};

// "Generate with AI" in the image picker: describe a picture, then pick one of the results
@customElement("image-generate")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    row-gap: 16px;
                    align-content: start;
                    padding-block-end: 16px;
                    color: var(--dark-gray-6);
                    font-size: 14px;
                }
                header {
                    display: flex;
                    align-items: center;
                    column-gap: 4px;
                }
                ::slotted([slot="back"]) {
                    margin-inline-start: -12px;
                }
                h2 {
                    margin: 0;
                    font-size: 16px;
                    font-weight: 600;
                }
                .badge {
                    margin-inline-start: auto;
                    padding: 3px 9px;
                    border-radius: 10px;
                    background-color: var(--light-blue-3);
                    color: var(--dark-blue-5);
                    font-size: 12px;
                    font-weight: 600;
                    white-space: nowrap;
                }
                section {
                    display: grid;
                    row-gap: 8px;
                }
                h3 {
                    margin: 0;
                    font-size: 14px;
                    font-weight: 600;
                }
                .hint {
                    margin: 0;
                    font-size: 13px;
                    color: var(--dark-gray-5);
                }
                ::slotted([slot="prompt"]) {
                    box-sizing: border-box;
                    width: 100%;
                    min-height: 88px;
                    padding: 10px 12px;
                    border: solid 1.5px var(--dark-blue-1);
                    border-radius: 12px;
                    background-color: var(--white);
                    color: var(--dark-gray-6);
                    font-family: inherit;
                    font-size: 15px;
                    line-height: 1.6;
                    resize: vertical;
                }
                .styles {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 8px;
                }
                .shapes {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 8px;
                }
                .row {
                    display: flex;
                    align-items: center;
                    column-gap: 12px;
                    padding: 10px 12px;
                    border: solid 1px var(--light-blue-3);
                    border-radius: 12px;
                    background-color: var(--white);
                }
                .row div {
                    flex: 1;
                    display: grid;
                    row-gap: 2px;
                }
                .screen {
                    box-sizing: border-box;
                    flex: none;
                    width: 40px;
                    height: 24px;
                    border: solid 2px var(--dark-blue-1);
                    border-radius: 4px;
                }
                .summary {
                    align-items: start;
                }
                .options {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }
                .actions {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }
                ::slotted([slot="main-action"]) {
                    grid-column: 1 / -1;
                    font-size: 15px;
                    white-space: nowrap;
                }
                .checked {
                    text-align: center;
                }
                ::slotted([slot="error"]) {
                    margin: 0;
                    padding: 10px 12px;
                    border-radius: 12px;
                    background-color: var(--light-red-alert);
                    color: var(--red-alert);
                    font-weight: 500;
                }
            `,
        ];
    }

    @property()
    mode: imageMode = "image";

    @property()
    step: GenerateStep = "describe";

    firstUpdated() {
        if (this.step === "describe") {
            this.querySelector("textarea")?.focus();
        }
    }

    private renderDescribe() {
        return html`
            <section>
                <h3>${STR_DESCRIBE[this.mode]}</h3>
                <slot name="prompt"></slot>
                <p class="hint">${STR_TIP[this.mode]}</p>
            </section>
            <section>
                <h3>${STR_STYLE}</h3>
                <div class="styles"><slot name="styles"></slot></div>
            </section>
            ${this.mode === "image"
                ? html`
                      <section>
                          <h3>${STR_SHAPE}</h3>
                          <div class="shapes"><slot name="shapes"></slot></div>
                      </section>
                  `
                : html`
                      <div class="row">
                          <span class="screen"></span>
                          <div>
                              <h3>${STR_BACKGROUND_SIZE}</h3>
                              <p class="hint">${STR_BACKGROUND_SIZE_HINT}</p>
                          </div>
                      </div>
                  `}
            <div class="row">
                <div>
                    <h3>${STR_TRANSPARENT}</h3>
                    <p class="hint">${STR_TRANSPARENT_HINT[this.mode]}</p>
                </div>
                <slot name="transparent"></slot>
            </div>
        `;
    }

    private renderResults() {
        return html`
            <div class="row summary"><slot name="summary"></slot></div>
            <p class="hint" role="status">
                ${this.step === "drawing" ? STR_DRAWING[this.mode] : STR_PICK}
            </p>
            <div class="options"><slot name="options"></slot></div>
        `;
    }

    render() {
        return html`
            <header>
                <slot name="back"></slot>
                <h2>${STR_TITLE[this.mode]}</h2>
                <span class="badge">${STR_AI}</span>
            </header>
            <slot name="error"></slot>
            ${this.step === "describe"
                ? this.renderDescribe()
                : this.renderResults()}
            <div class="actions">
                <slot name="main-action"></slot>
                <slot name="actions"></slot>
            </div>
            ${this.step === "describe"
                ? html`<p class="hint checked">${STR_CHECKED}</p>`
                : nothing}
        `;
    }
}
