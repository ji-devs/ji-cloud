import { mediaUi } from "@utils/path";
import { LitElement, html, css, customElement, property, state } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars } from "@elements/entry/asset/ai-creator/styles";

export interface ThemeOption {
    id: string;
    label: string;
    category: string;
    premium: boolean;
}

export interface ActivityOption {
    id: string;
    label: string;
}

/**
 * AR8b: change the look. Every Jigzi theme, by category, with search.
 *
 * Events: `select` {id} (the app checks Pro themes and sets `selected`), `apply-to`
 * {target: "all" | module id}, `done`, `close`.
 */
@customElement("ai-theme-picker")
export class _ extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    position: fixed;
                    inset: 0;
                    z-index: 100;
                    background-color: rgba(25, 33, 80, 0.45);
                    display: grid;
                    place-items: center;
                }
                .panel {
                    background-color: #fff;
                    border-radius: 20px;
                    width: min(1100px, 94vw);
                    max-height: 92vh;
                    display: grid;
                    grid-template-rows: auto auto auto 1fr auto;
                    gap: 14px;
                    padding: 24px 28px;
                    box-sizing: border-box;
                }
                .kicker {
                    font-size: 12px;
                    font-weight: 700;
                    letter-spacing: 1px;
                    color: #6b7590;
                }
                h1 {
                    margin: 4px 0;
                    font-size: 24px;
                }
                .sub {
                    font-size: 14px;
                    color: #4a5374;
                }
                .close {
                    position: absolute;
                    margin-left: calc(min(1100px, 94vw) - 90px);
                    border: none;
                    background: none;
                    font-size: 22px;
                    cursor: pointer;
                }
                .bar {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 12px;
                    align-items: center;
                    justify-content: space-between;
                }
                .apply {
                    display: flex;
                    gap: 8px;
                    align-items: center;
                    font-size: 13px;
                }
                .seg {
                    display: inline-flex;
                    border: 1px solid var(--ai-border-2);
                    border-radius: 999px;
                    overflow: hidden;
                }
                .seg button,
                .tabs button {
                    border: none;
                    background: #fff;
                    padding: 6px 14px;
                    font-family: inherit;
                    font-size: 13px;
                    cursor: pointer;
                    color: var(--ai-chip-text);
                }
                .seg button.on,
                .tabs button.on {
                    background-color: var(--ai-blue);
                    color: #fff;
                }
                select,
                input[type="search"] {
                    height: 34px;
                    border-radius: 999px;
                    border: 1px solid var(--ai-border-2);
                    padding: 0 14px;
                    font-family: inherit;
                    font-size: 13px;
                }
                input[type="search"] {
                    width: 240px;
                }
                .tabs {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                }
                .tabs button {
                    border: 1px solid var(--ai-border-2);
                    border-radius: 999px;
                }
                .grid {
                    overflow-y: auto;
                    min-height: 0;
                    display: grid;
                    grid-template-columns: repeat(6, minmax(0, 1fr));
                    grid-auto-rows: max-content;
                    gap: 12px;
                    align-content: start;
                    padding: 4px;
                }
                .theme {
                    display: flex;
                    flex-direction: column;
                    position: relative;
                    border: 3px solid transparent;
                    border-radius: 12px;
                    padding: 0;
                    background: #fff;
                    cursor: pointer;
                    text-align: left;
                    font-family: inherit;
                    box-shadow: 0 1px 4px rgba(25, 33, 80, 0.15);
                    overflow: hidden;
                }
                .theme.selected {
                    border-color: var(--ai-blue);
                }
                .theme img {
                    display: block;
                    flex: none;
                    width: 100%;
                    height: auto;
                    aspect-ratio: 16 / 9;
                    object-fit: cover;
                    background-color: #eef2f8;
                }
                .label {
                    font-size: 12px;
                    padding: 6px 8px;
                    color: var(--ai-navy);
                }
                .pro {
                    position: absolute;
                    top: 6px;
                    right: 6px;
                    font-size: 9px;
                    font-weight: 700;
                    background-color: var(--ai-navy);
                    color: #fff;
                    border-radius: 4px;
                    padding: 1px 5px;
                }
                .ai {
                    position: absolute;
                    top: 6px;
                    left: 6px;
                    font-size: 9px;
                    font-weight: 700;
                    background-color: var(--ai-yellow);
                    color: var(--ai-navy);
                    border-radius: 4px;
                    padding: 1px 5px;
                }
                .check {
                    position: absolute;
                    bottom: 34px;
                    right: 6px;
                    width: 22px;
                    height: 22px;
                    border-radius: 11px;
                    background-color: var(--ai-blue);
                    color: #fff;
                    display: grid;
                    place-items: center;
                    font-size: 13px;
                }
                footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 13px;
                    color: #6b7590;
                }
                .done {
                    border-radius: 999px;
                    padding: 10px 26px;
                    border: none;
                    background-color: var(--ai-navy);
                    color: #fff;
                    font-family: inherit;
                    font-weight: 600;
                    font-size: 15px;
                    cursor: pointer;
                }
                .done:disabled {
                    opacity: 0.5;
                }
            `,
        ];
    }

    @property({ type: Array }) themes: Array<ThemeOption> = [];
    @property({ type: Array }) categories: Array<string> = [];
    @property({ type: String }) selected: string = "";
    @property({ type: String }) aiPick: string = "";
    @property({ type: String }) aiPickLabel: string = "";
    @property({ type: String }) topic: string = "";
    @property({ type: Array }) activities: Array<ActivityOption> = [];
    /** "all" or a module id */
    @property({ type: String }) applyTo: string = "all";
    @property({ type: Boolean }) busy: boolean = false;
    /** Why Done failed */
    @property({ type: String }) error: string = "";

    @state() private tab: string = "All";
    @state() private search: string = "";
    @state() private choosingOne: boolean = false;

    private fire(name: string, detail?: object) {
        this.dispatchEvent(new CustomEvent(name, { detail }));
    }

    render() {
        const q = this.search.trim().toLowerCase();
        const shown = this.themes.filter(
            (t) => (this.tab === "All" || t.category === this.tab) && (!q || t.label.toLowerCase().includes(q))
        );
        const count = (c: string) => this.themes.filter((t) => t.category === c).length;
        return html`
            <div class="panel" role="dialog" aria-label="Change the look">
                <div>
                    <button class="close" aria-label="Close" @click=${() => this.fire("close")}>×</button>
                    <div class="kicker">LOOK · ALL JIGZI THEMES</div>
                    <h1>Change the look</h1>
                    <div class="sub">
                        Every theme in Jigzi, the same ones you pick from in any activity.
                        ${this.aiPickLabel
                            ? html`The AI picked <strong>${this.aiPickLabel}</strong> for <span dir="auto">${this.topic}</span>.`
                            : nothing}
                    </div>
                </div>
                <div class="bar">
                    <div class="apply">
                        Apply to
                        <span class="seg">
                            <button class=${this.applyTo === "all" ? "on" : ""}
                                @click=${() => {
                                    this.choosingOne = false;
                                    this.fire("apply-to", { target: "all" });
                                }}>All ${this.activities.length} activities</button>
                            <button class=${this.applyTo !== "all" ? "on" : ""}
                                @click=${() => (this.choosingOne = true)}>One activity…</button>
                        </span>
                        ${this.choosingOne || this.applyTo !== "all"
                            ? html`<select @change=${(e: Event) =>
                                  this.fire("apply-to", { target: (e.target as HTMLSelectElement).value })}>
                                  <option value="" ?selected=${this.applyTo === "all"} disabled>Pick an activity</option>
                                  ${this.activities.map(
                                      (a) => html`<option value=${a.id} ?selected=${a.id === this.applyTo}>${a.label}</option>`
                                  )}
                              </select>`
                            : nothing}
                    </div>
                    <input type="search" placeholder="Search ${this.themes.length} themes" .value=${this.search}
                        @input=${(e: Event) => (this.search = (e.target as HTMLInputElement).value)} />
                </div>
                <div class="tabs">
                    <button class=${this.tab === "All" ? "on" : ""} @click=${() => (this.tab = "All")}>
                        All ${this.themes.length}
                    </button>
                    ${this.categories.map(
                        (c) => html`<button class=${this.tab === c ? "on" : ""} @click=${() => (this.tab = c)}>
                            ${c} ${count(c)}
                        </button>`
                    )}
                </div>
                <div class="grid">
                    <!-- TODO(surprise-me): tile goes here, first in the grid -->
                    ${shown.map(
                        (t) => html`<button class="theme ${t.id === this.selected ? "selected" : ""}"
                            @click=${() => this.fire("select", { id: t.id })}>
                            <img loading="lazy" src=${mediaUi(`theme/${t.id}/bg.jpg`)} alt="" />
                            ${t.id === this.aiPick ? html`<span class="ai">PICKED BY AI</span>` : nothing}
                            ${t.premium ? html`<span class="pro">PRO</span>` : nothing}
                            ${t.id === this.selected ? html`<span class="check">✓</span>` : nothing}
                            <div class="label">${t.label}</div>
                        </button>`
                    )}
                </div>
                <footer>
                    <span>${this.error || "One activity different? Open it and use Design → Theme, as in any JIG."}</span>
                    <button class="done" ?disabled=${this.busy} @click=${() => this.fire("done")}>Done</button>
                </footer>
            </div>
        `;
    }
}
