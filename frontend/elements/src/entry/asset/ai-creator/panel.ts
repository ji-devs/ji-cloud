import { LitElement, html, css, customElement, property } from "lit-element";

/**
 * The AI Creator's panel in the JIG editor's main area: the chat and brief cards side by side,
 * or one centred card.
 */
@customElement("ai-creator-panel")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                /* the edit page is fixed to the window, so the panel fits it or scrolls itself */
                :host {
                    box-sizing: border-box;
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
                    grid-template-rows: minmax(0, 1fr);
                    gap: 24px;
                    height: 100dvh;
                    max-width: 1400px;
                    margin: 0 auto;
                    padding: 24px;
                    overflow-y: auto;
                }
                :host([single]) {
                    grid-template-columns: minmax(0, 760px);
                    grid-template-rows: auto;
                    justify-content: center;
                    align-content: center;
                }
            `,
        ];
    }

    /** One centred card */
    @property({ type: Boolean, reflect: true })
    single: boolean = false;

    render() {
        return html`
            <slot name="chat"></slot>
            <slot name="brief"></slot>
            <slot name="single"></slot>
        `;
    }
}
