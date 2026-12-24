import { LitElement, html, css, customElement, property } from "lit-element";
import { imageMode } from "./image-select";
import "@elements/core/loaders/skeleton";

// One generated picture to pick, or its placeholder while it's drawn (no src)
@customElement("image-generate-option")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    aspect-ratio: 1 / 1;
                }
                :host([mode="background"]) {
                    aspect-ratio: 16 / 9;
                }
                loader-skeleton {
                    box-sizing: border-box;
                    display: block;
                    height: 100%;
                    border: solid 1px var(--light-blue-4);
                    border-radius: 12px;
                    overflow: hidden;
                }
                button {
                    box-sizing: border-box;
                    display: block;
                    width: 100%;
                    height: 100%;
                    padding: 0;
                    border: solid 3px var(--light-blue-3);
                    border-radius: 12px;
                    overflow: hidden;
                    background-color: var(--white);
                    cursor: pointer;
                }
                button:hover {
                    border-color: var(--light-blue-5);
                }
                button[aria-pressed="true"] {
                    border-color: var(--dark-blue-1);
                }
                button:focus-visible {
                    outline: solid 2px var(--dark-blue-3);
                    outline-offset: 2px;
                }
                img {
                    display: block;
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                }
                :host([mode="background"]) img {
                    object-fit: cover;
                }
            `,
        ];
    }

    @property({ reflect: true })
    mode: imageMode = "image";

    @property()
    src: string = "";

    @property()
    label: string = "";

    @property({ type: Boolean })
    selected: boolean = false;

    render() {
        return this.src
            ? html`
                  <button
                      type="button"
                      aria-label=${this.label}
                      aria-pressed=${this.selected ? "true" : "false"}
                  >
                      <img src=${this.src} alt="" draggable="false" />
                  </button>
              `
            : html`<loader-skeleton></loader-skeleton>`;
    }
}
