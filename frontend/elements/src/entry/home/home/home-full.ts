import { LitElement, html, css, customElement, property } from "lit-element";

@customElement("home-full")
export class _ extends LitElement {
    static get styles() {
        return [css`
            @media (max-width: 768px) {
                :host {
                    min-width: 0;
                }
            }
        `];
    }

    render() {
        return html`
            <main>
                <slot></slot>
            </main>
        `;
    }
}
