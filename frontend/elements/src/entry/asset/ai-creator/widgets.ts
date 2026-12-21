import { mediaUi } from "@utils/path";
import { LitElement, html, css, customElement, property, state } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars } from "./styles";

const moduleIcon = (kind: string) =>
    mediaUi(`entry/jig/modules/small/${
        kind === "word-puzzles" ? "find-answer" : kind
    }.svg`);

const cardStyles = css`
    .card {
        background-color: #fff;
        border: 1px solid var(--ai-border);
        border-radius: 16px;
        padding: 16px;
    }
    .kicker {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 1px;
        color: #6b7590;
        text-transform: uppercase;
    }
    button.pill {
        border-radius: 999px;
        padding: 8px 18px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        border: 2px solid var(--ai-red);
        background-color: #fff;
        color: var(--ai-red);
    }
    button.pill.red {
        background-color: var(--ai-red);
        color: #fff;
    }
    button.pill.navy {
        border-color: var(--ai-navy);
        background-color: var(--ai-navy);
        color: #fff;
    }
    button.pill:disabled {
        opacity: 0.5;
        cursor: default;
    }
`;

/** AR0: the three JIG types. Fires `pick-type` for Assess & Review. */
@customElement("ai-creator-type-cards")
export class TypeCards extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            cardStyles,
            css`
                :host {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 12px;
                }
                .card {
                    display: grid;
                    gap: 8px;
                    align-content: start;
                    text-align: left;
                    font-family: inherit;
                    color: inherit;
                }
                button.card {
                    cursor: pointer;
                    border: 2px solid var(--ai-blue);
                }
                button.card:hover {
                    background-color: var(--ai-fill-2);
                }
                .card.disabled {
                    opacity: 0.6;
                }
                .badge {
                    justify-self: start;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 0.5px;
                    padding: 2px 8px;
                    border-radius: 6px;
                    background-color: #e3e6ee;
                    color: #6b7590;
                }
                .badge.green {
                    background-color: #dff5e7;
                    color: var(--ai-green);
                }
                h3 {
                    margin: 0;
                    font-size: 16px;
                }
                p {
                    margin: 0;
                    font-size: 13px;
                    line-height: 1.4;
                }
                .icons {
                    display: flex;
                    gap: 4px;
                }
                .icons img {
                    width: 24px;
                    height: 24px;
                }
            `,
        ];
    }

    render() {
        return html`
            <button class="card" @click=${() => this.dispatchEvent(new CustomEvent("pick-type"))}>
                <span class="badge green">AVAILABLE NOW</span>
                <h3>Assess &amp; Review</h3>
                <p>
                    Check what students know. One bank of questions, shuffled across several game
                    activities every time they play.
                </p>
                <div class="icons">
                    ${["card-quiz", "matching", "memory", "word-puzzles"].map(
                        (kind) => html`<img src=${moduleIcon(kind)} alt="" />`
                    )}
                </div>
            </button>
            <div class="card disabled" aria-disabled="true">
                <span class="badge">COMING SOON</span>
                <h3>Teach &amp; Explore</h3>
                <p>Deeper learning: the AI builds a JIG that teaches a topic step by step.</p>
            </div>
            <div class="card disabled" aria-disabled="true">
                <span class="badge">COMING SOON</span>
                <h3>Student Creator</h3>
                <p>Students make something themselves, like a poster, story or quiz for classmates.</p>
            </div>
        `;
    }
}

/** AR1: a holiday or parsha suggestion. Fires `pick` from its button. */
@customElement("ai-creator-suggestion-card")
export class SuggestionCard extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            cardStyles,
            css`
                :host {
                    display: block;
                }
                .card {
                    display: grid;
                    grid-template-columns: auto 1fr auto;
                    align-items: center;
                    gap: 14px;
                }
                .icon {
                    width: 44px;
                    height: 44px;
                    border-radius: 12px;
                    background-color: var(--ai-fill);
                    display: grid;
                    place-items: center;
                    font-size: 22px;
                }
                .name {
                    font-weight: 700;
                    font-size: 16px;
                }
                .sub {
                    font-size: 13px;
                    color: #6b7590;
                }
            `,
        ];
    }

    @property({ type: String }) icon: "calendar" | "book" = "calendar";
    @property({ type: String }) kicker: string = "";
    @property({ type: String }) name: string = "";
    @property({ type: String }) sub: string = "";
    @property({ type: String }) button: string = "";
    /** The red (recommended) button */
    @property({ type: Boolean }) primary: boolean = false;

    render() {
        return html`
            <div class="card">
                <div class="icon">${this.icon === "calendar" ? "📅" : "📖"}</div>
                <div>
                    <div class="kicker">${this.kicker}</div>
                    <div class="name" dir="auto">${this.name}</div>
                    <div class="sub">${this.sub}</div>
                </div>
                <button
                    class="pill ${this.primary ? "red" : ""}"
                    @click=${() => this.dispatchEvent(new CustomEvent("pick"))}
                >
                    ${this.button}
                </button>
            </div>
        `;
    }
}

export interface Chip {
    label: string;
    recommended?: boolean;
    selected?: boolean;
    /** Opens a 5–50 number input instead of firing */
    number?: boolean;
}

/**
 * Quick replies. Fires `chip` with `{ index, label }`, or `number` with `{ value }` from the
 * "Other number" input.
 */
@customElement("ai-creator-chips")
export class Chips extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 8px;
                }
                button {
                    border-radius: 999px;
                    padding: 8px 16px;
                    border: 1px solid var(--ai-border-2);
                    background-color: #fff;
                    color: var(--ai-chip-text);
                    font-family: inherit;
                    font-size: 14px;
                    font-weight: 500;
                    cursor: pointer;
                }
                button.recommended {
                    background-color: var(--ai-red);
                    border-color: var(--ai-red);
                    color: #fff;
                }
                button.selected {
                    background-color: var(--ai-fill);
                    border: 2px solid var(--ai-blue);
                }
                button:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                form {
                    display: inline-flex;
                    gap: 6px;
                    align-items: center;
                }
                input {
                    width: 72px;
                    height: 34px;
                    border-radius: 999px;
                    border: 2px solid var(--ai-blue);
                    padding: 0 12px;
                    font-family: inherit;
                    font-size: 14px;
                }
            `,
        ];
    }

    @property({ type: Array }) chips: Array<Chip> = [];
    @property({ type: Boolean }) disabled: boolean = false;
    @state() private numberOpen = false;

    private onChip(chip: Chip, index: number) {
        if (chip.number) {
            this.numberOpen = true;
            return;
        }
        this.dispatchEvent(new CustomEvent("chip", { detail: { index, label: chip.label } }));
    }

    private onNumber(e: Event) {
        e.preventDefault();
        const input = this.shadowRoot!.querySelector("input") as HTMLInputElement;
        const value = Math.round(Number(input.value));
        if (!Number.isFinite(value) || value < 5 || value > 50) {
            input.setCustomValidity("Pick a number from 5 to 50");
            input.reportValidity();
            return;
        }
        this.numberOpen = false;
        this.dispatchEvent(new CustomEvent("number", { detail: { value } }));
    }

    render() {
        return html`${this.chips.map((chip, index) =>
            chip.number && this.numberOpen
                ? html`<form @submit=${this.onNumber}>
                      <input type="number" min="5" max="50" autofocus @input=${(e: Event) =>
                          (e.target as HTMLInputElement).setCustomValidity("")} />
                      <button type="submit">OK</button>
                  </form>`
                : html`<button
                      class="${chip.recommended ? "recommended" : ""} ${chip.selected ? "selected" : ""}"
                      ?disabled=${this.disabled}
                      @click=${() => this.onChip(chip, index)}
                  >
                      ${chip.label}
                  </button>`
        )}`;
    }
}

export interface SourceRow {
    name: string;
    meta: string;
    status: "uploading" | "reading" | "read" | "error";
    progress?: number;
    error?: string;
}

/**
 * AR2: the upload card. Fires `pick-document`, `add-link` (`{ url }`), `skip-sources` and
 * `use-sources`. Files dropped on it bubble up as `drop` events for the app to read.
 */
@customElement("ai-creator-upload")
export class Upload extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            cardStyles,
            css`
                :host {
                    display: block;
                }
                .card {
                    display: grid;
                    gap: 14px;
                }
                .drop {
                    border: 2px dashed var(--ai-border-2);
                    border-radius: 14px;
                    background-color: var(--ai-fill-2);
                    padding: 18px;
                    display: grid;
                    gap: 12px;
                    justify-items: center;
                    text-align: center;
                }
                :host([dragging]) .drop {
                    border-color: var(--ai-blue);
                    background-color: var(--ai-fill);
                }
                .buttons {
                    display: flex;
                    gap: 12px;
                }
                .option {
                    border: 1px solid var(--ai-border-2);
                    background-color: #fff;
                    border-radius: 12px;
                    padding: 10px 16px;
                    text-align: left;
                    cursor: pointer;
                    font-family: inherit;
                    color: inherit;
                }
                .option strong {
                    display: block;
                    font-size: 14px;
                }
                .option span {
                    font-size: 12px;
                    color: #6b7590;
                }
                form {
                    display: flex;
                    gap: 8px;
                    width: 100%;
                }
                form input {
                    flex: 1;
                    height: 36px;
                    border-radius: 999px;
                    border: 1px solid var(--ai-border-2);
                    padding: 0 14px;
                    font-family: inherit;
                }
                ul {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: grid;
                    gap: 8px;
                }
                li {
                    display: grid;
                    grid-template-columns: 1fr auto;
                    align-items: center;
                    gap: 8px;
                    border: 1px solid var(--ai-border);
                    border-radius: 10px;
                    padding: 8px 12px;
                }
                .name {
                    font-weight: 600;
                    font-size: 14px;
                }
                .meta {
                    font-size: 12px;
                    color: #6b7590;
                }
                .status {
                    font-size: 12px;
                    font-weight: 600;
                }
                .status.read {
                    color: var(--ai-green);
                }
                .status.error {
                    color: var(--ai-red);
                }
                progress {
                    width: 80px;
                }
                footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }
                .link {
                    background: none;
                    border: none;
                    color: var(--ai-link);
                    text-decoration: underline;
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 13px;
                    padding: 0;
                }
            `,
        ];
    }

    @property({ type: Array }) sources: Array<SourceRow> = [];
    @property({ type: Boolean, reflect: true }) dragging: boolean = false;
    @state() private linkOpen = false;

    updated(changed: Map<string, unknown>) {
        // the link field takes the keyboard when it opens
        if (changed.has("linkOpen") && this.linkOpen) {
            (this.shadowRoot!.querySelector("form input") as HTMLInputElement | null)?.focus();
        }
    }

    private onLink(e: Event) {
        e.preventDefault();
        const input = this.shadowRoot!.querySelector("form input") as HTMLInputElement;
        const url = input.value.trim();
        if (!url) return;
        input.value = "";
        this.linkOpen = false;
        this.dispatchEvent(new CustomEvent("add-link", { detail: { url } }));
    }

    render() {
        const read = this.sources.filter((s) => s.status === "read").length;
        return html`
            <div class="card">
                <div class="drop">
                    <strong>Drop a lesson or worksheet here</strong>
                    <div class="buttons">
                        <button class="option" @click=${() => this.dispatchEvent(new CustomEvent("pick-document"))}>
                            <strong>Document</strong><span>PDF or text · under 5 MB</span>
                        </button>
                        <button class="option" @click=${() => (this.linkOpen = !this.linkOpen)}>
                            <strong>Link</strong><span>Web page</span>
                        </button>
                    </div>
                    ${this.linkOpen
                        ? html`<form @submit=${this.onLink}>
                              <input type="url" placeholder="https://" autofocus />
                              <button class="pill navy" type="submit">Add</button>
                          </form>`
                        : nothing}
                </div>
                ${this.sources.length
                    ? html`<ul>
                          ${this.sources.map(
                              (s) => html`<li>
                                  <div>
                                      <div class="name" dir="auto">${s.name}</div>
                                      <div class="meta">${s.meta}</div>
                                  </div>
                                  ${s.status === "uploading"
                                      ? html`<progress max="1" value=${s.progress ?? 0}></progress>`
                                      : s.status === "reading"
                                      ? html`<span class="status">Reading…</span>`
                                      : s.status === "read"
                                      ? html`<span class="status read">✓ Read</span>`
                                      : html`<span class="status error">${s.error || "Can't read"}</span>`}
                              </li>`
                          )}
                      </ul>`
                    : nothing}
                <footer>
                    <button class="link" @click=${() => this.dispatchEvent(new CustomEvent("skip-sources"))}>
                        I don't have anything — write it all for me
                    </button>
                    ${read > 0
                        ? html`<button
                              class="pill navy"
                              @click=${() => this.dispatchEvent(new CustomEvent("use-sources"))}
                          >
                              Use these ${read}
                          </button>`
                        : nothing}
                </footer>
            </div>
        `;
    }
}

export interface ActivityTile {
    kind: string;
    label: string;
    checked: boolean;
    isNew?: boolean;
}

/** AR4: the activity tiles. Fires `toggle` (`{ kind }`) and `use-activities`. */
@customElement("ai-creator-activities")
export class Activities extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            cardStyles,
            css`
                :host {
                    display: grid;
                    gap: 12px;
                }
                .tiles {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
                    gap: 10px;
                }
                .tile {
                    position: relative;
                    border: 2px solid var(--ai-border);
                    border-radius: 14px;
                    background-color: #fff;
                    padding: 16px 10px 12px;
                    display: grid;
                    justify-items: center;
                    gap: 8px;
                    cursor: pointer;
                    font-family: inherit;
                    color: inherit;
                    font-size: 13px;
                    font-weight: 600;
                }
                .tile.checked {
                    border-color: var(--ai-blue);
                    background-color: var(--ai-fill-2);
                }
                .tile img {
                    width: 40px;
                    height: 40px;
                }
                .check {
                    position: absolute;
                    top: 8px;
                    right: 8px;
                    width: 18px;
                    height: 18px;
                    border-radius: 5px;
                    border: 2px solid var(--ai-border-2);
                    display: grid;
                    place-items: center;
                    font-size: 12px;
                    color: #fff;
                }
                .tile.checked .check {
                    background-color: var(--ai-blue);
                    border-color: var(--ai-blue);
                }
                .new {
                    position: absolute;
                    top: 8px;
                    left: 8px;
                    font-size: 9px;
                    font-weight: 700;
                    background-color: var(--ai-yellow);
                    border-radius: 4px;
                    padding: 1px 5px;
                }
                footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 13px;
                    color: #6b7590;
                }
            `,
        ];
    }

    @property({ type: Array }) tiles: Array<ActivityTile> = [];
    @property({ type: String }) summary: string = "";

    render() {
        const k = this.tiles.filter((t) => t.checked).length;
        return html`
            <div class="tiles">
                ${this.tiles.map(
                    (t) => html`<button
                        class="tile ${t.checked ? "checked" : ""}"
                        aria-pressed=${t.checked ? "true" : "false"}
                        @click=${() => this.dispatchEvent(new CustomEvent("toggle", { detail: { kind: t.kind } }))}
                    >
                        ${t.isNew ? html`<span class="new">NEW</span>` : nothing}
                        <span class="check">${t.checked ? "✓" : ""}</span>
                        <img src=${moduleIcon(t.kind)} alt="" />
                        ${t.label}
                    </button>`
                )}
            </div>
            <footer>
                <span>${this.summary}</span>
                <button
                    class="pill navy"
                    ?disabled=${k === 0}
                    @click=${() => this.dispatchEvent(new CustomEvent("use-activities"))}
                >
                    Use these ${k}
                </button>
            </footer>
        `;
    }
}

export interface PlanActivity {
    kind: string;
    label: string;
    perPlay: number;
}

/** AR5: the plan card */
@customElement("ai-creator-plan")
export class Plan extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            cardStyles,
            css`
                :host {
                    display: block;
                }
                .card {
                    display: grid;
                    gap: 14px;
                }
                .count {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    font-size: 14px;
                }
                .pill-navy {
                    background-color: var(--ai-navy);
                    color: #fff;
                    border-radius: 999px;
                    padding: 4px 14px;
                    font-weight: 700;
                }
                .activities {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 14px;
                }
                .activity {
                    display: grid;
                    justify-items: center;
                    font-size: 12px;
                    gap: 2px;
                }
                .activity img {
                    width: 36px;
                    height: 36px;
                }
                .per {
                    color: #6b7590;
                }
                .note {
                    font-size: 13px;
                    color: var(--ai-link);
                }
                .look {
                    display: grid;
                    grid-template-columns: 112px 1fr;
                    gap: 12px;
                    align-items: center;
                    font-size: 13px;
                }
                .look img {
                    width: 112px;
                    aspect-ratio: 16 / 9;
                    object-fit: cover;
                    border-radius: 8px;
                }
            `,
        ];
    }

    @property({ type: Number }) count: number = 0;
    /** "from your lesson" or "written by AI" */
    @property({ type: Boolean }) fromLesson: boolean = false;
    @property({ type: Array }) activities: Array<PlanActivity> = [];
    @property({ type: String }) themeId: string = "";
    @property({ type: String }) themeLabel: string = "";
    @property({ type: String }) topic: string = "";

    render() {
        const k = this.activities.length;
        return html`
            <div class="card">
                <div class="count">
                    <span class="pill-navy">${this.count} questions</span>
                    <span>→ ${this.fromLesson ? "from your lesson" : "written by AI"}, shared out across ${k} activities</span>
                </div>
                <div class="activities">
                    ${this.activities.map(
                        (a) => html`<div class="activity">
                            <img src=${moduleIcon(a.kind)} alt="" />
                            <span>${a.label}</span>
                            <span class="per">~${a.perPlay}</span>
                        </div>`
                    )}
                </div>
                <div class="note">⤨ Every time a student plays, the questions are reshuffled into different activities.</div>
                ${this.themeId
                    ? html`<div class="look">
                          <img src=${mediaUi(`theme/${this.themeId}/bg.jpg`)} alt="" />
                          <div>
                              <strong>Look:</strong> “${this.themeLabel}”, a Jigzi theme I'll use for
                              <span dir="auto">${this.topic}</span>. You can change it after it's built.
                          </div>
                      </div>`
                    : nothing}
            </div>
        `;
    }
}
