import { LitElement, html, css, customElement, property, state } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars, richText } from "@elements/entry/asset/ai-creator/styles";

export interface BankRow {
    id: string;
    question: string;
    answer: string;
    sourceRef?: string;
    /** Activity chip label → fits */
    fits: Array<{ label: string; fits: boolean }>;
    /** A proposal from regenerate or shorten, waiting for accept or reject */
    proposal?: { question: string; answer: string } | null;
    isNew?: boolean;
    hasVoiceover?: boolean;
    /** Too long for the game cards */
    tooLong?: boolean;
}

// must match MAX_QUESTION_CHARS and MAX_ANSWER_CHARS in shared/rust/src/domain/jig/assess_review.rs
const MAX_QUESTION_CHARS = 80;
const MAX_ANSWER_CHARS = 40;

/**
 * AR7: the question bank. Edits are made in place and sent as events; the app keeps the rows.
 *
 * Events: `add`, `regenerate-all`, `regenerate` {id}, `save-row` {id, question, answer},
 * `delete-row` {id}, `accept` {id}, `reject` {id}, `accept-all`, `reject-all`, `shorten`,
 * `drop-word-puzzles`, `show-all`, `save`, `ready`, `voiceover` {id}, and in a review `back`.
 *
 * Slot `voiceover`: the recorder of the question `voiceoverId`, shown under its row.
 */
@customElement("ai-question-bank")
export class _ extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: block;
                    padding: 32px 40px;
                    background-color: var(--ai-page);
                    /* the edit page is fixed to the window, so each view scrolls itself */
                    height: 100dvh;
                    overflow-y: auto;
                    box-sizing: border-box;
                }
                .card {
                    background-color: #fff;
                    border-radius: 20px;
                    box-shadow: 0 6px 24px rgba(25, 33, 80, 0.15);
                    padding: 28px 32px;
                    display: grid;
                    gap: 16px;
                    max-width: 1100px;
                    margin: 0 auto;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    gap: 16px;
                    align-items: flex-start;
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
                .actions {
                    display: flex;
                    gap: 8px;
                    flex: none;
                }
                button {
                    font-family: inherit;
                    cursor: pointer;
                }
                .pill {
                    border-radius: 999px;
                    padding: 8px 16px;
                    font-size: 14px;
                    font-weight: 600;
                    border: 1px solid var(--ai-border-2);
                    background-color: #fff;
                    color: var(--ai-chip-text);
                }
                .pill.red {
                    background-color: var(--ai-red);
                    border-color: var(--ai-red);
                    color: #fff;
                }
                .pill.navy {
                    background-color: var(--ai-navy);
                    border-color: var(--ai-navy);
                    color: #fff;
                }
                .pill:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                .notice {
                    background-color: #fff8db;
                    border: 1px solid var(--ai-yellow);
                    border-radius: 12px;
                    padding: 12px 16px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    font-size: 14px;
                }
                .notice .buttons {
                    display: flex;
                    gap: 8px;
                    flex: none;
                }
                .message {
                    font-size: 14px;
                    color: #6b7590;
                }
                .proposals {
                    display: flex;
                    gap: 8px;
                    align-items: center;
                    font-size: 13px;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                }
                th {
                    text-align: left;
                    font-size: 11px;
                    letter-spacing: 1px;
                    color: #6b7590;
                    padding: 6px 8px;
                    border-bottom: 1px solid var(--ai-border);
                }
                td {
                    padding: 10px 8px;
                    border-bottom: 1px solid #eef2f8;
                    vertical-align: top;
                    font-size: 14px;
                }
                tr.proposal td {
                    background-color: #fffbe8;
                }
                .num {
                    color: #8a93ad;
                    width: 28px;
                }
                .from {
                    font-size: 11px;
                    color: #8a93ad;
                    margin-top: 2px;
                }
                .too-long {
                    font-size: 12px;
                    font-weight: 600;
                    color: #c23a43;
                    margin-top: 2px;
                }
                .answer {
                    color: var(--ai-green);
                    font-weight: 600;
                }
                .old {
                    text-decoration: line-through;
                    color: #a0a7bb;
                    font-size: 12px;
                }
                .chips {
                    display: flex;
                    gap: 4px;
                    flex-wrap: wrap;
                }
                .chip {
                    font-size: 10px;
                    font-weight: 700;
                    border-radius: 6px;
                    padding: 2px 6px;
                    background-color: var(--ai-fill);
                    color: var(--ai-chip-text);
                }
                .chip.no {
                    background-color: #ffe5e7;
                    color: #c23a43;
                }
                .row-actions {
                    display: flex;
                    gap: 4px;
                    white-space: nowrap;
                }
                .icon {
                    border: none;
                    background: none;
                    font-size: 16px;
                    padding: 2px 6px;
                    border-radius: 6px;
                    color: var(--ai-link);
                }
                .icon.on {
                    background-color: var(--ai-fill);
                }
                .icon.recorded {
                    color: var(--ai-green);
                }
                .voiceover td {
                    background-color: var(--ai-fill-2);
                }
                .voiceover-title {
                    font-weight: 600;
                    margin-bottom: 8px;
                }
                .voiceover slot {
                    display: block;
                    max-width: 420px;
                }
                .icon:hover {
                    background-color: var(--ai-fill);
                }
                .edit input {
                    width: 100%;
                    box-sizing: border-box;
                    height: 32px;
                    border: 1px solid var(--ai-border-2);
                    border-radius: 8px;
                    padding: 0 8px;
                    font-family: inherit;
                    font-size: 14px;
                }
                .edit-actions {
                    display: flex;
                    gap: 6px;
                    margin-top: 6px;
                }
                .small {
                    border-radius: 999px;
                    border: none;
                    padding: 4px 12px;
                    font-size: 12px;
                    background-color: var(--ai-navy);
                    color: #fff;
                }
                .small.light {
                    background-color: #e3e6ee;
                    color: var(--ai-navy);
                }
                .small.danger {
                    background-color: #ffe5e7;
                    color: #c23a43;
                }
                footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 13px;
                    color: #6b7590;
                    /* always in view: this is the next step */
                    position: sticky;
                    /* down to the window's edge, over the page's padding */
                    bottom: -32px;
                    background-color: #fff;
                    padding: 12px 0;
                    border-top: 1px solid var(--ai-border);
                }
                footer .actions {
                    align-items: center;
                }
                .link {
                    background: none;
                    border: none;
                    color: var(--ai-link);
                    text-decoration: underline;
                    padding: 0;
                    font-size: 13px;
                }
            `,
        ];
    }

    /** The AI Creator's review: the modules are made after it */
    @property({ type: Boolean }) review: boolean = false;
    @property({ type: String }) kicker: string = "";
    @property({ type: String }) heading: string = "";
    /** **bold** allowed */
    @property({ type: String }) sourceLine: string = "";
    /** ARX6: the text (**bold** allowed; empty for none), whether to offer Shorten, and the
     * "Use {k} activities instead" label (empty for none) */
    @property({ type: Object }) notice: { text: string; shorten: boolean; drop: string } = {
        text: "",
        shorten: false,
        drop: "",
    };
    @property({ type: String }) message: string = "";
    @property({ type: Array }) rows: Array<BankRow> = [];
    @property({ type: Number }) total: number = 0;
    @property({ type: Boolean }) showAll: boolean = false;
    @property({ type: Boolean }) busy: boolean = false;
    /** There are unsaved changes */
    @property({ type: Boolean }) dirty: boolean = false;
    /** The question whose voiceover recorder is open (empty for none) */
    @property({ type: String }) voiceoverId: string = "";

    @state() private editing: string | null = null;

    private fire(name: string, detail?: object) {
        this.dispatchEvent(new CustomEvent(name, { detail }));
    }

    private renderRow(row: BankRow, n: number) {
        const editing = this.editing === row.id || (row.isNew && this.editing === null && !row.question);
        if (editing) {
            const save = (e: Event) => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const [q, a] = Array.from(form.querySelectorAll("input")).map((i) => (i as HTMLInputElement).value.trim());
                if (!q || !a) return;
                this.editing = null;
                this.fire("save-row", { id: row.id, question: q, answer: a });
            };
            return html`<tr>
                <td class="num">${n}</td>
                <td colspan="4">
                    <form class="edit" @submit=${save}>
                        <input dir="auto" maxlength=${MAX_QUESTION_CHARS} placeholder="Question" .value=${row.question} />
                        <input dir="auto" maxlength=${MAX_ANSWER_CHARS} placeholder="Answer" .value=${row.answer} style="margin-top:6px" />
                        <div class="edit-actions">
                            <button class="small" type="submit">Done</button>
                            <button class="small light" type="button" @click=${() => (this.editing = null)}>Cancel</button>
                            <button class="small danger" type="button" @click=${() => {
                                this.editing = null;
                                this.fire("delete-row", { id: row.id });
                            }}>Delete</button>
                        </div>
                    </form>
                </td>
            </tr>`;
        }
        const p = row.proposal;
        return html`<tr class=${p ? "proposal" : ""}>
            <td class="num">${n}</td>
            <td>
                <div dir="auto">${p ? p.question : row.question}</div>
                ${p && p.question !== row.question ? html`<div class="old" dir="auto">${row.question}</div>` : nothing}
                ${row.tooLong ? html`<div class="too-long">Too long for the cards. Shorten it with ✎ or ↻.</div>` : nothing}
                ${row.sourceRef ? html`<div class="from">From: ${row.sourceRef}</div>` : nothing}
            </td>
            <td>
                <div class="answer" dir="auto">${p ? p.answer : row.answer}</div>
                ${p && p.answer !== row.answer ? html`<div class="old" dir="auto">${row.answer}</div>` : nothing}
            </td>
            <td>
                <div class="chips">
                    ${row.fits.map((f) => html`<span class="chip ${f.fits ? "" : "no"}">${f.label}</span>`)}
                </div>
            </td>
            <td>
                ${p
                    ? html`<div class="row-actions">
                          <button class="small" @click=${() => this.fire("accept", { id: row.id })}>Accept</button>
                          <button class="small light" @click=${() => this.fire("reject", { id: row.id })}>Reject</button>
                      </div>`
                    : html`<div class="row-actions">
                          <button class="icon" title="Write a new question" ?disabled=${this.busy}
                              @click=${() => this.fire("regenerate", { id: row.id })}>↻</button>
                          <button class="icon ${row.hasVoiceover ? "recorded" : ""} ${this.voiceoverId === row.id ? "on" : ""}"
                              title=${row.hasVoiceover ? "Voiceover recorded: listen or change it" : "Record a voiceover"}
                              aria-expanded=${this.voiceoverId === row.id ? "true" : "false"}
                              @click=${() => this.fire("voiceover", { id: row.id })}>${row.hasVoiceover ? "🔊" : "🎤"}</button>
                          <button class="icon" title="Edit" @click=${() => (this.editing = row.id)}>✎</button>
                      </div>`}
            </td>
        </tr>`;
    }

    private renderVoiceover(row: BankRow) {
        if (row.id !== this.voiceoverId) return nothing;
        return html`<tr class="voiceover">
            <td></td>
            <td colspan="4">
                <div class="voiceover-title">Voiceover: read this question aloud in your own voice</div>
                <slot name="voiceover"></slot>
            </td>
        </tr>`;
    }

    render() {
        const proposals = this.rows.filter((r) => r.proposal).length;
        const blocked = proposals > 0 ? "Accept or reject the proposed changes first" : "";
        const shown = this.showAll ? this.rows : this.rows.slice(0, 20);
        return html`
            <div class="card">
                <header>
                    <div>
                        <div class="kicker">${this.kicker}</div>
                        <h1 dir="auto">${this.heading}</h1>
                        <div class="sub">${richText(this.sourceLine)}</div>
                    </div>
                    <div class="actions">
                        <button class="pill" ?disabled=${this.busy || this.rows.length >= 50}
                            @click=${() => this.fire("add")}>+ Add a question</button>
                        <button class="pill" ?disabled=${this.busy}
                            @click=${() => this.fire("regenerate-all")}>↻ Regenerate all</button>
                    </div>
                </header>
                ${this.notice.text
                    ? html`<div class="notice">
                          <span>${richText(this.notice.text)}</span>
                          <span class="buttons">
                              ${this.notice.shorten
                                  ? html`<button class="pill red" ?disabled=${this.busy} @click=${() => this.fire("shorten")}>
                                        Shorten the answers
                                    </button>`
                                  : nothing}
                              ${this.notice.drop
                                  ? html`<button class="pill" ?disabled=${this.busy} @click=${() => this.fire("drop-word-puzzles")}>
                                        ${this.notice.drop}
                                    </button>`
                                  : nothing}
                          </span>
                      </div>`
                    : nothing}
                ${this.message ? html`<div class="message">${this.message}</div>` : nothing}
                ${proposals
                    ? html`<div class="proposals">
                          ${proposals} proposed change${proposals === 1 ? "" : "s"}:
                          <button class="small" @click=${() => this.fire("accept-all")}>Accept all</button>
                          <button class="small light" @click=${() => this.fire("reject-all")}>Reject all</button>
                      </div>`
                    : nothing}
                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>QUESTION</th>
                            <th>ANSWER</th>
                            <th>CAN GO IN</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${shown.map((row, i) => html`${this.renderRow(row, i + 1)}${this.renderVoiceover(row)}`)}
                    </tbody>
                </table>
                <footer>
                    <span>
                        Showing ${shown.length} of ${this.rows.length}
                        ${!this.showAll && this.rows.length > shown.length
                            ? html`· <button class="link" @click=${() => this.fire("show-all")}>Show all</button>`
                            : nothing}
                    </span>
                    <span class="actions">
                        ${this.review
                            ? html`<button class="pill" ?disabled=${this.busy} @click=${() => this.fire("back")}>
                                  Back to the brief
                              </button>`
                            : nothing}
                        <button class="pill" ?disabled=${this.busy || proposals > 0 || !this.dirty}
                            title=${blocked} @click=${() => this.fire("save")}>
                            Save changes
                        </button>
                        <button class="pill red" ?disabled=${this.busy || proposals > 0 || !this.rows.length}
                            title=${blocked || (this.review ? "Make the modules from these questions" : "Open the side panel to preview your JIG")}
                            @click=${() => this.fire("ready")}>
                            ${this.review ? "Create modules" : "Ready →"}
                        </button>
                    </span>
                </footer>
            </div>
        `;
    }
}
