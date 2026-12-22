import { LitElement, html, css, customElement, property, state } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars } from "./styles";

export interface Option {
    value: string;
    label: string;
}

export interface BriefRow {
    /** jig_type | topic | age_group | sources | number_of_questions | activities | difficulty | language */
    field: string;
    label: string;
    required: boolean;
    /** Empty when missing */
    value: string;
    /** chosen | suggested | from chat | uploaded | default */
    tag?: string;
    /** text | ages | number | activities | difficulty | language | none */
    editor: string;
    /** Options of a multi-select or select */
    options?: Array<Option>;
    /** The selected option values */
    selected?: Array<string>;
}

/**
 * The brief panel (§7.3). Tapping a row opens its inline editor; an edit fires `brief-edit`
 * with `{ field, value }` (a string, or an array of strings for multi-selects). The footer
 * button fires `build` when ready.
 */
@customElement("ai-creator-brief")
export class Brief extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: grid;
                    grid-template-rows: auto auto 1fr auto;
                    background-color: #fff;
                    border-radius: 20px;
                    box-shadow: 0 6px 24px rgba(25, 33, 80, 0.15);
                    overflow: hidden;
                    min-height: 0;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    padding: 18px 20px 10px;
                }
                h2 {
                    margin: 0;
                    font-size: 17px;
                }
                .hint {
                    font-size: 11px;
                    color: #8a93ad;
                }
                .banner {
                    margin: 0 20px 10px;
                    padding: 10px 12px;
                    border-radius: 10px;
                    font-size: 13px;
                    background-color: #ffeef0;
                    color: #c23a43;
                }
                .banner.ok {
                    background-color: #e3f6ea;
                    color: #23844a;
                }
                .note {
                    margin: 0 20px 10px;
                    font-size: 13px;
                    color: #6b7590;
                }
                .rows {
                    overflow-y: auto;
                    padding: 0 20px 12px;
                    display: grid;
                    align-content: start;
                    gap: 8px;
                }
                .row {
                    border: 1px solid var(--ai-border);
                    border-radius: 12px;
                    padding: 8px 12px;
                    display: grid;
                    gap: 2px;
                    cursor: pointer;
                    text-align: left;
                    background: #fff;
                    font-family: inherit;
                    color: inherit;
                }
                .row.missing {
                    border-color: var(--ai-red);
                }
                .row.static {
                    cursor: default;
                }
                .top {
                    display: flex;
                    justify-content: space-between;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 0.8px;
                    text-transform: uppercase;
                    color: #6b7590;
                }
                .req {
                    color: var(--ai-red);
                }
                .value {
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    font-size: 14px;
                    font-weight: 600;
                }
                .value .empty-req {
                    color: var(--ai-red);
                    font-weight: 500;
                }
                .value .empty-opt {
                    color: #a0a7bb;
                    font-weight: 500;
                }
                .tag {
                    flex: none;
                    font-size: 10px;
                    font-weight: 500;
                    color: #8a93ad;
                    background-color: var(--ai-fill-2);
                    border-radius: 6px;
                    padding: 1px 6px;
                    align-self: center;
                }
                .editor {
                    display: grid;
                    gap: 6px;
                    padding-top: 6px;
                }
                .editor input[type="text"],
                .editor input[type="number"],
                .editor select {
                    height: 34px;
                    border-radius: 8px;
                    border: 1px solid var(--ai-border-2);
                    padding: 0 10px;
                    font-family: inherit;
                    font-size: 14px;
                }
                .editor label {
                    display: flex;
                    gap: 8px;
                    align-items: center;
                    font-size: 13px;
                    font-weight: 500;
                }
                .editor .actions {
                    display: flex;
                    gap: 8px;
                    justify-content: flex-end;
                }
                .editor button {
                    border-radius: 999px;
                    border: none;
                    padding: 6px 14px;
                    font-family: inherit;
                    cursor: pointer;
                    background-color: var(--ai-navy);
                    color: #fff;
                }
                .editor button.cancel {
                    background-color: #e3e6ee;
                    color: var(--ai-navy);
                }
                footer {
                    padding: 12px 20px 20px;
                    border-top: 1px solid var(--ai-border);
                }
                .build {
                    width: 100%;
                    height: 52px;
                    border-radius: 26px;
                    border: none;
                    font-family: inherit;
                    font-size: 15px;
                    font-weight: 700;
                    background-color: #d8dce6;
                    color: #6b7590;
                    cursor: default;
                }
                .build.ready {
                    background-color: var(--ai-red);
                    color: #fff;
                    cursor: pointer;
                }
            `,
        ];
    }

    @property({ type: String }) heading: string = "Your brief";
    /** "missing" (red), "ok" (green) or "" (none) */
    @property({ type: String }) bannerKind: string = "";
    @property({ type: String }) bannerText: string = "";
    @property({ type: String }) note: string = "";
    @property({ type: Array }) rows: Array<BriefRow> = [];
    @property({ type: String }) buttonLabel: string = "";
    @property({ type: Boolean }) ready: boolean = false;
    @property({ type: Boolean }) busy: boolean = false;

    @state() private editing: string | null = null;

    private fire(field: string, value: string | string[]) {
        this.editing = null;
        this.dispatchEvent(new CustomEvent("brief-edit", { detail: { field, value } }));
    }

    private editor(row: BriefRow) {
        const cancel = html`<button class="cancel" type="button" @click=${(e: Event) => {
            e.stopPropagation();
            this.editing = null;
        }}>Cancel</button>`;
        const stop = (e: Event) => e.stopPropagation();
        switch (row.editor) {
            case "text":
            case "number": {
                const submit = (e: Event) => {
                    e.preventDefault();
                    const input = (e.target as HTMLFormElement).querySelector("input") as HTMLInputElement;
                    const value = input.value.trim();
                    if (row.editor === "number") {
                        const n = Math.round(Number(value));
                        if (!Number.isFinite(n) || n < 5 || n > 50) {
                            input.setCustomValidity("Pick a number from 5 to 50");
                            input.reportValidity();
                            return;
                        }
                        this.fire(row.field, String(n));
                    } else if (value) {
                        this.fire(row.field, value);
                    }
                };
                return html`<form class="editor" @click=${stop} @submit=${submit}>
                    ${row.editor === "number"
                        ? html`<input type="number" min="5" max="50" .value=${row.value} @input=${(e: Event) =>
                              (e.target as HTMLInputElement).setCustomValidity("")} />`
                        : html`<input type="text" dir="auto" maxlength="200" .value=${row.value} />`}
                    <div class="actions">${cancel}<button type="submit">Save</button></div>
                </form>`;
            }
            case "ages":
            case "activities": {
                const submit = (e: Event) => {
                    e.preventDefault();
                    const checked = Array.from(
                        (e.target as HTMLFormElement).querySelectorAll("input:checked")
                    ).map((i) => (i as HTMLInputElement).value);
                    if (checked.length) this.fire(row.field, checked);
                };
                return html`<form class="editor" @click=${stop} @submit=${submit}>
                    ${(row.options || []).map(
                        (o) => html`<label
                            ><input
                                type="checkbox"
                                value=${o.value}
                                ?checked=${(row.selected || []).includes(o.value)}
                            />${o.label}</label
                        >`
                    )}
                    <div class="actions">${cancel}<button type="submit">Save</button></div>
                </form>`;
            }
            case "difficulty":
            case "language": {
                const submit = (e: Event) => {
                    e.preventDefault();
                    const select = (e.target as HTMLFormElement).querySelector("select") as HTMLSelectElement;
                    this.fire(row.field, select.value);
                };
                return html`<form class="editor" @click=${stop} @submit=${submit}>
                    <select>
                        ${(row.options || []).map(
                            (o) =>
                                html`<option value=${o.value} ?selected=${(row.selected || []).includes(o.value)}>
                                    ${o.label}
                                </option>`
                        )}
                    </select>
                    <div class="actions">${cancel}<button type="submit">Save</button></div>
                </form>`;
            }
            default:
                return nothing;
        }
    }

    private renderRow(row: BriefRow) {
        const missing = !row.value;
        const editable = row.editor !== "none";
        const open = this.editing === row.field;
        return html`<div
            class="row ${missing && row.required ? "missing" : ""} ${editable ? "" : "static"}"
            role=${editable ? "button" : nothing}
            tabindex=${editable ? "0" : nothing}
            @click=${() => {
                if (editable && !open && !this.busy) this.editing = row.field;
            }}
        >
            <div class="top">
                <span>${row.label}</span>
                ${!row.required
                    ? html`<span>OPTIONAL</span>`
                    : missing
                    ? html`<span class="req">REQUIRED</span>`
                    : nothing}
            </div>
            <div class="value">
                ${missing
                    ? html`<span class=${row.required ? "empty-req" : "empty-opt"}
                          >${row.required ? "Still missing" : "Optional"}</span
                      >`
                    : html`<span dir="auto">${row.value}</span>`}
                ${!missing && row.tag ? html`<span class="tag">${row.tag}</span>` : nothing}
            </div>
            ${open ? this.editor(row) : nothing}
        </div>`;
    }

    render() {
        return html`
            <header>
                <h2>${this.heading}</h2>
                <span class="hint">Tap to edit</span>
            </header>
            <div>
                ${this.bannerKind
                    ? html`<div class="banner ${this.bannerKind === "ok" ? "ok" : ""}">
                          ${this.bannerKind === "ok" ? "✓ " : ""}${this.bannerText}
                      </div>`
                    : nothing}
                ${this.note ? html`<div class="note">${this.note}</div>` : nothing}
            </div>
            <div class="rows">${this.rows.map((row) => this.renderRow(row))}</div>
            <footer>
                <button
                    class="build ${this.ready ? "ready" : ""}"
                    ?disabled=${!this.ready || this.busy}
                    @click=${() => this.dispatchEvent(new CustomEvent("build"))}
                >
                    ${this.buttonLabel}
                </button>
            </footer>
        `;
    }
}
