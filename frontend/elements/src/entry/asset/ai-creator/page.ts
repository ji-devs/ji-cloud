import { LitElement, html, css, customElement, property } from "lit-element";
import { aiCreatorVars } from "./styles";

/**
 * The AI Creator page: the site header, then on a blue page either the chat and brief cards
 * side by side (AR0–AR5) or one centred card (AR6).
 */
@customElement("ai-creator-page")
export class _ extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: grid;
                    grid-template-rows: auto 1fr;
                    min-height: 100dvh;
                    min-width: 1024px;
                    background-color: var(--ai-page);
                }
                main {
                    box-sizing: border-box;
                    padding: 32px 40px;
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) 340px;
                    gap: 24px;
                    max-width: 1400px;
                    width: 100%;
                    margin: 0 auto;
                    height: calc(100dvh - 88px);
                    min-height: 560px;
                }
                :host([single]) main {
                    grid-template-columns: minmax(0, 760px);
                    justify-content: center;
                    align-content: start;
                    height: auto;
                }
                ::slotted(*) {
                    min-height: 0;
                }
            `,
        ];
    }

    /** One centred card (AR6) */
    @property({ type: Boolean, reflect: true })
    single: boolean = false;

    render() {
        return html`
            <slot name="header"></slot>
            <main>
                <slot name="chat"></slot>
                <slot name="brief"></slot>
                <slot name="single"></slot>
            </main>
        `;
    }
}
