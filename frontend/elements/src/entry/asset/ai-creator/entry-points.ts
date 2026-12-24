import { LitElement, html, css, customElement } from "lit-element";
import { aiCreatorVars, sparkle } from "./styles";

const STR_TAGLINE = "Describe what you need and get a ready-to-edit JIG in seconds";

/** E1: the AI Creator button under the Home search bar. Fires `open`. */
@customElement("ai-creator-home-button")
export class HomeButton extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: grid;
                    justify-items: center;
                    gap: 6px;
                    margin-top: 18px;
                }
                button {
                    display: inline-flex;
                    align-items: center;
                    gap: 10px;
                    border: none;
                    border-radius: 999px;
                    background-color: var(--ai-navy);
                    color: #fff;
                    padding: 10px 22px;
                    font-family: inherit;
                    font-size: 16px;
                    font-weight: 700;
                    cursor: pointer;
                    box-shadow: 0 4px 14px rgba(25, 33, 80, 0.25);
                }
                .icon {
                    color: var(--ai-yellow);
                    display: grid;
                }
                .new {
                    font-size: 10px;
                    font-weight: 800;
                    background-color: var(--ai-yellow);
                    color: var(--ai-navy);
                    border-radius: 6px;
                    padding: 2px 6px;
                }
                p {
                    margin: 0;
                    font-size: 13px;
                    color: var(--ai-navy);
                }
            `,
        ];
    }

    render() {
        return html`
            <button @click=${() => this.dispatchEvent(new CustomEvent("open"))}>
                <span class="icon">${sparkle}</span> AI Creator <span class="new">NEW</span>
            </button>
            <p>${STR_TAGLINE}</p>
        `;
    }
}

/** The AI Creator button at the top of an empty JIG in the editor */
@customElement("ai-creator-button")
export class EditorButton extends LitElement {
    static get styles() {
        return [
            css`
                button {
                    display: inline-flex;
                    align-items: center;
                    gap: 10px;
                    min-height: 44px;
                    border: none;
                    border-radius: 22px;
                    padding: 0 22px;
                    background-color: var(--dark-blue-8);
                    color: var(--white);
                    font-family: Poppins, sans-serif;
                    font-size: 16px;
                    font-weight: 600;
                    white-space: nowrap;
                    cursor: pointer;
                }
                button:focus-visible {
                    outline: 3px solid var(--main-blue);
                    outline-offset: 2px;
                }
                .icon {
                    display: grid;
                    color: var(--main-yellow);
                }
            `,
        ];
    }

    render() {
        return html`<button type="button"><span class="icon">${sparkle}</span> AI Creator</button>`;
    }
}

/** E2: the AI Creator card in the Studio. Fires `open` and `gallery`. */
@customElement("ai-creator-studio-card")
export class StudioCard extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: block;
                    width: 212px;
                    position: relative;
                }
                .tab {
                    position: absolute;
                    top: -12px;
                    left: 50%;
                    transform: translateX(-50%);
                    background-color: var(--ai-yellow);
                    color: var(--ai-navy);
                    font-size: 11px;
                    font-weight: 800;
                    border-radius: 8px;
                    padding: 3px 12px;
                }
                .card {
                    height: 448px;
                    box-sizing: border-box;
                    border-radius: 24px;
                    background-color: #fffde6;
                    border: 3px solid var(--ai-yellow);
                    display: grid;
                    grid-template-rows: 1fr auto auto auto;
                    justify-items: center;
                    align-items: center;
                    gap: 16px;
                    padding: 28px 20px;
                    text-align: center;
                    cursor: pointer;
                }
                .tile {
                    width: 120px;
                    height: 120px;
                    border-radius: 28px;
                    background-color: var(--ai-navy);
                    color: var(--ai-yellow);
                    display: grid;
                    place-items: center;
                }
                .tile svg {
                    width: 56px;
                    height: 56px;
                }
                .pill {
                    border: none;
                    border-radius: 999px;
                    background-color: var(--ai-red);
                    color: #fff;
                    font-family: inherit;
                    font-weight: 700;
                    font-size: 16px;
                    padding: 10px 24px;
                    cursor: pointer;
                }
                .link {
                    border: none;
                    background: none;
                    color: var(--ai-link);
                    font-family: inherit;
                    font-size: 15px;
                    cursor: pointer;
                }
                p {
                    margin: 0;
                    font-size: 14px;
                    color: var(--ai-navy);
                }
            `,
        ];
    }

    render() {
        return html`
            <span class="tab">NEW</span>
            <div class="card" @click=${() => this.dispatchEvent(new CustomEvent("open"))}>
                <div class="tile">${sparkle}</div>
                <button class="pill">AI Creator</button>
                <button class="link" @click=${(e: Event) => {
                    e.stopPropagation();
                    this.dispatchEvent(new CustomEvent("gallery"));
                }}>My AI creations</button>
                <p>${STR_TAGLINE}.</p>
            </div>
        `;
    }
}
