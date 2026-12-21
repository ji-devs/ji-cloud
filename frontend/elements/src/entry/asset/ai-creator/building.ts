import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars, richText } from "./styles";

export interface BuildStep {
    label: string;
    /** done | current | waiting | error */
    state: string;
    meta?: string;
}

export interface Latest {
    n: number;
    question: string;
    answer: string;
}

/**
 * AR6: the build card, and ARX5 when it stops. Fires `finish-rest` and `start-again`.
 */
@customElement("ai-creator-building")
export class Building extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: grid;
                    gap: 18px;
                    background-color: #fff;
                    border-radius: 20px;
                    box-shadow: 0 6px 24px rgba(25, 33, 80, 0.15);
                    padding: 32px 36px;
                    width: 760px;
                    max-width: 100%;
                    box-sizing: border-box;
                    justify-self: center;
                }
                .kicker {
                    font-size: 12px;
                    font-weight: 700;
                    letter-spacing: 1px;
                    color: #6b7590;
                    text-transform: uppercase;
                }
                h1 {
                    margin: 0;
                    font-size: 26px;
                }
                p {
                    margin: 0;
                    font-size: 15px;
                    line-height: 1.5;
                }
                .bar {
                    height: 10px;
                    border-radius: 5px;
                    background-color: var(--ai-fill);
                    overflow: hidden;
                }
                .bar div {
                    height: 100%;
                    background-color: var(--ai-blue);
                    transition: width 0.4s;
                }
                :host([error]) .bar div {
                    background-color: var(--ai-red);
                }
                ol {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: grid;
                    gap: 10px;
                }
                li {
                    display: grid;
                    grid-template-columns: 24px 1fr auto;
                    gap: 10px;
                    align-items: center;
                    font-size: 15px;
                    color: #8a93ad;
                }
                li.done {
                    color: var(--ai-navy);
                }
                li.current {
                    color: var(--ai-blue);
                    font-weight: 700;
                }
                li.error {
                    color: var(--ai-red);
                    font-weight: 700;
                }
                .mark {
                    width: 22px;
                    height: 22px;
                    border-radius: 11px;
                    border: 2px solid #d3d8e4;
                    display: grid;
                    place-items: center;
                    font-size: 13px;
                    box-sizing: border-box;
                }
                li.done .mark {
                    background-color: var(--ai-green);
                    border-color: var(--ai-green);
                    color: #fff;
                }
                li.current .mark {
                    border-color: var(--ai-blue);
                    border-top-color: transparent;
                    animation: spin 0.9s linear infinite;
                }
                li.error .mark {
                    background-color: var(--ai-red);
                    border-color: var(--ai-red);
                    color: #fff;
                }
                @keyframes spin {
                    to {
                        transform: rotate(360deg);
                    }
                }
                .meta {
                    font-size: 13px;
                    font-weight: 500;
                }
                .latest {
                    border-radius: 14px;
                    background-color: var(--ai-fill-2);
                    padding: 14px 16px;
                    display: grid;
                    gap: 6px;
                }
                .latest .kicker {
                    margin-bottom: 4px;
                }
                .q {
                    font-size: 13px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .a {
                    color: var(--ai-green);
                    font-weight: 600;
                }
                .note {
                    font-size: 13px;
                    color: #6b7590;
                }
                .actions {
                    display: flex;
                    gap: 12px;
                }
                button {
                    border-radius: 999px;
                    padding: 10px 22px;
                    font-family: inherit;
                    font-size: 15px;
                    font-weight: 600;
                    cursor: pointer;
                    border: 2px solid var(--ai-navy);
                    background-color: #fff;
                    color: var(--ai-navy);
                }
                button.primary {
                    background-color: var(--ai-navy);
                    color: #fff;
                }
                button:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
            `,
        ];
    }

    @property({ type: String }) kicker: string = "";
    @property({ type: String }) heading: string = "Building your JIG…";
    @property({ type: String }) text: string = "";
    /** 0–1 */
    @property({ type: Number }) progress: number = 0;
    @property({ type: Array }) steps: Array<BuildStep> = [];
    @property({ type: Array }) latest: Array<Latest> = [];
    /** The build stopped (ARX5) */
    @property({ type: Boolean, reflect: true }) error: boolean = false;
    @property({ type: String }) note: string = "";
    @property({ type: Boolean }) busy: boolean = false;
    /** "Finish the rest" is offered (not after the build gave up) */
    @property({ type: Boolean }) canRetry: boolean = true;

    render() {
        return html`
            <div class="kicker" dir="auto">${this.kicker}</div>
            <h1>${this.heading}</h1>
            <p>${richText(this.text)}</p>
            <div class="bar"><div style="width: ${Math.round(Math.min(1, Math.max(0, this.progress)) * 100)}%"></div></div>
            <ol>
                ${this.steps.map(
                    (s) => html`<li class=${s.state}>
                        <span class="mark"
                            >${s.state === "done" ? "✓" : s.state === "error" ? "!" : ""}</span
                        >
                        <span>${s.label}</span>
                        <span class="meta">${s.state === "waiting" ? "" : s.meta || ""}</span>
                    </li>`
                )}
            </ol>
            ${this.latest.length
                ? html`<div class="latest">
                      <div class="kicker">Latest questions</div>
                      ${this.latest.map(
                          (l) => html`<div class="q" dir="auto">
                              ${l.n} · ${l.question} · <span class="a">${l.answer}</span>
                          </div>`
                      )}
                  </div>`
                : nothing}
            <slot></slot>
            ${this.error
                ? html`${this.note ? html`<div class="note">${this.note}</div>` : nothing}
                      <div class="actions">
                          ${this.canRetry
                              ? html`<button
                                    class="primary"
                                    ?disabled=${this.busy}
                                    @click=${() => this.dispatchEvent(new CustomEvent("finish-rest"))}
                                >
                                    Finish the rest
                                </button>`
                              : nothing}
                          <button ?disabled=${this.busy} @click=${() => this.dispatchEvent(new CustomEvent("start-again"))}>
                              Start again
                          </button>
                      </div>`
                : nothing}
        `;
    }
}
