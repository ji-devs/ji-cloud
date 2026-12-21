import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing, svg } from "lit-html";

/** The assistant's mark: a four-point spark */
const SPARK = svg`<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.5 4.6 2.4 7.1 7 8.6-4.6 1.5-6.5 4-7 8.4-.5-4.4-2.4-6.9-7-8.4 4.6-1.5 6.5-4 7-8.6z"/><path d="M19 15c.2 1.6.9 2.5 2.5 3-1.6.5-2.3 1.4-2.5 3-.2-1.6-.9-2.5-2.5-3 1.6-.5 2.3-1.4 2.5-3z" opacity=".7"/></svg>`;

/**
 * The current version of the picture, large, on a checkerboard so transparency shows. While the
 * assistant works (`busy`), the picture dims under an overlay: a light sweep, the assistant's
 * glowing mark, `busyLabel` and three rising dots. Still for whoever asks for less motion.
 */
@customElement("image-ai-edit-canvas")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                }
                .frame {
                    position: relative;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    border-radius: 10px;
                    overflow: hidden;
                    background-color: #fff;
                    background-image: linear-gradient(45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(-45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #e5e7ef 75%),
                        linear-gradient(-45deg, transparent 75%, #e5e7ef 75%);
                    background-size: 20px 20px;
                    background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
                    min-height: 240px;
                    padding: 8px;
                }
                img {
                    max-width: 100%;
                    max-height: var(--ai-edit-max-height, 480px);
                    display: block;
                    user-select: none;
                    -webkit-user-drag: none;
                    transition: opacity 0.3s, filter 0.3s;
                }
                .busy img {
                    opacity: 0.45;
                    filter: blur(1px) saturate(0.7);
                }
                .overlay {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    pointer-events: none;
                }
                .sweep {
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(
                        100deg,
                        rgba(255, 255, 255, 0) 30%,
                        rgba(255, 255, 255, 0.55) 50%,
                        rgba(255, 255, 255, 0) 70%
                    );
                    background-size: 250% 100%;
                    animation: ai-edit-sweep 1.8s linear infinite;
                }
                .pill {
                    position: relative;
                    display: inline-flex;
                    align-items: center;
                    gap: 12px;
                    padding: 12px 20px;
                    border-radius: 999px;
                    background-color: rgba(255, 255, 255, 0.92);
                    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.12);
                    font-size: 16px;
                    color: var(--dark-gray-6, #383838);
                }
                .mark {
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    background-color: #fff;
                    color: var(--main-blue, #5590fc);
                    animation: ai-edit-glow 1.8s ease-in-out infinite;
                }
                .spark {
                    display: inline-flex;
                    animation: ai-edit-spark 1.8s ease-in-out infinite;
                }
                .dots {
                    display: inline-flex;
                    gap: 4px;
                }
                .dots > span {
                    width: 6px;
                    height: 6px;
                    border-radius: 50%;
                    background-color: var(--main-blue, #5590fc);
                    animation: ai-edit-dot 1.2s ease-in-out infinite;
                }
                .dots > span:nth-child(2) {
                    animation-delay: 0.15s;
                }
                .dots > span:nth-child(3) {
                    animation-delay: 0.3s;
                }
                @keyframes ai-edit-sweep {
                    from {
                        background-position: 150% 0;
                    }
                    to {
                        background-position: -100% 0;
                    }
                }
                @keyframes ai-edit-glow {
                    0%,
                    100% {
                        box-shadow: inset 0 0 0 1.5px #8db4ff, 0 0 0 0 rgba(85, 144, 252, 0);
                    }
                    50% {
                        box-shadow: inset 0 0 0 1.5px #8db4ff, 0 0 0 8px rgba(85, 144, 252, 0.2);
                    }
                }
                @keyframes ai-edit-spark {
                    0%,
                    100% {
                        transform: rotate(0deg) scale(1);
                    }
                    50% {
                        transform: rotate(18deg) scale(1.12);
                    }
                }
                @keyframes ai-edit-dot {
                    0%,
                    60%,
                    100% {
                        transform: translateY(0);
                        opacity: 0.35;
                    }
                    30% {
                        transform: translateY(-4px);
                        opacity: 1;
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .sweep,
                    .mark,
                    .spark,
                    .dots > span {
                        animation: none;
                    }
                }
                .label {
                    text-align: center;
                    margin-top: 4px;
                    font-size: 13px;
                    color: var(--dark-gray-5, #555);
                }
            `,
        ];
    }

    @property()
    src: string = "";

    @property()
    label: string = "";

    @property({ type: Number })
    width: number = 0;

    @property({ type: Number })
    height: number = 0;

    /** The assistant is working on the next version */
    @property({ type: Boolean })
    busy: boolean = false;

    /** What it's doing, e.g. "Generating the new image" */
    @property()
    busyLabel: string = "";

    render() {
        return html`
            <div class="frame ${this.busy ? "busy" : ""}">
                ${this.src
                    ? html`<img
                          src=${this.src}
                          draggable="false"
                          @error=${() =>
                              this.dispatchEvent(new CustomEvent("image-error", {}))}
                      />`
                    : nothing}
                ${this.busy
                    ? html`<div class="overlay" role="status">
                          <div class="sweep"></div>
                          <div class="pill">
                              <span class="mark" aria-hidden="true"
                                  ><span class="spark">${SPARK}</span></span
                              >
                              <span>${this.busyLabel || "Working"}</span>
                              <span class="dots" aria-hidden="true"
                                  ><span></span><span></span><span></span
                              ></span>
                          </div>
                      </div>`
                    : nothing}
            </div>
            ${this.label ? html`<div class="label">${this.label}</div>` : nothing}
        `;
    }
}
