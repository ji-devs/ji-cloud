import { LitElement, html, css, customElement, property } from "lit-element";

const STR_STROKE = "Stroke";
const STR_OF = "of";

/** "Stroke 2 of 3" with dots: green done, blue current, grey to do. */
@customElement("tracing-stroke-counter")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: inline-flex;
                    align-items: center;
                    gap: 14rem;
                    padding: 10rem 22rem;
                    border-radius: 28rem;
                    background: #ffffff;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    font-family: Poppins, sans-serif;
                    font-size: 22rem;
                    font-weight: 600;
                    color: var(--dark-blue-8, #192150);
                }
                .dots {
                    display: flex;
                    gap: 8rem;
                }
                .dot {
                    width: 16rem;
                    height: 16rem;
                    border-radius: 50%;
                    background: #c4c9d6;
                }
                .dot.done {
                    background: #1f9d55;
                }
                .dot.current {
                    background: #2565d5;
                }
            `,
        ];
    }

    @property({ type: Number })
    current: number = 0;

    @property({ type: Number })
    total: number = 0;

    /** One flag per stroke */
    @property({ type: Array })
    done: boolean[] = [];

    render() {
        const shown = Math.min(this.current + 1, this.total);
        return html`
            <span role="status">${STR_STROKE} ${shown} ${STR_OF} ${this.total}</span>
            <span class="dots" aria-hidden="true">
                ${Array.from({ length: this.total }).map((_, i) => {
                    const cls = this.done[i] ? "done" : i === this.current ? "current" : "";
                    return html`<span class="dot ${cls}"></span>`;
                })}
            </span>
        `;
    }
}
