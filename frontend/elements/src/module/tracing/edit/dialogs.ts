import { LitElement, html, css, customElement, property, internalProperty } from "lit-element";
import { emitAction } from "./action";
import { readFont, FontResult, MAX_FONT_BYTES } from "./font";
import "@elements/core/buttons/rectangle";

const STR_ADD_TITLE = "Add another language";
const STR_CLOSE = "Close";
const STR_NAME = "Language name";
const STR_DIRECTION = "Writing direction";
const STR_LTR = "Left → right";
const STR_RTL = "Right → left";
const STR_LETTERS = "Letters";
const STR_SOURCE_FONT = "Upload a font";
const STR_SOURCE_PICTURES = "Upload letter pictures";
const STR_FONT_FILE = "Font file (.ttf, .otf, .woff; up to 10 MB)";
const STR_FONT_TOO_LARGE = "The font file is larger than 10 MB.";
const STR_FONT_NO_LETTERS = "No letters were found in this font.";
const STR_FONT_UNREADABLE = "This font file could not be read.";
const STR_LETTERS_FOUND = "letters found";
const STR_HAS_CAPITALS = "Does this alphabet have capital letters?";
const STR_YES = "Yes";
const STR_NO = "No";
const STR_PICTURES = "Letter pictures";
const STR_UPLOADING = "Uploading…";
const STR_LETTER = "Letter";
const STR_CANCEL = "Cancel";
const STR_SUBMIT = "Add language and draw strokes";
const STR_MANAGE_TITLE = "Manage languages";
const STR_NONE_YET = "No languages have been added yet.";
const STR_HIDDEN = "Hidden";
const STR_HIDE = "Hide";
const STR_UNHIDE = "Unhide";

const dialogStyles = css`
    :host {
        position: fixed;
        inset: 0;
        z-index: 300;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(214, 228, 254, 0.8);
        font-family: Poppins, sans-serif;
        color: var(--dark-blue-8, #192150);
    }
    .dialog {
        width: 560px;
        max-height: 90vh;
        overflow: auto;
        border-radius: 16px;
        background: #ffffff;
        box-shadow: 0 3px 16px 0 rgba(0, 0, 0, 0.16);
        padding: 28px 32px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        font-size: 15px;
    }
    .head {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    h2 {
        margin: 0;
        font-size: 24px;
    }
    .close {
        border: none;
        background: none;
        font-size: 22px;
        cursor: pointer;
        color: inherit;
    }
    fieldset {
        border: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    legend,
    .label {
        font-weight: 600;
        margin-bottom: 6px;
        padding: 0;
    }
    input[type="text"] {
        font: inherit;
        padding: 8px 12px;
        border-radius: 8px;
        border: solid 1px var(--light-blue-6, #6ca1fc);
    }
    .row {
        display: flex;
        gap: 16px;
        flex-wrap: wrap;
    }
    .error {
        color: #c2410c;
    }
    .found {
        font-weight: 600;
        color: #1f9d55;
    }
    .pictures {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
    }
    .picture {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .picture img {
        width: 100%;
        aspect-ratio: 1;
        object-fit: contain;
        background: #f3f8fe;
        border-radius: 8px;
    }
    .picture input {
        width: 100%;
        box-sizing: border-box;
    }
    .actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
    }
    button.primary,
    button.secondary {
        font: inherit;
        font-weight: 600;
        padding: 10px 22px;
        border-radius: 22px;
        cursor: pointer;
    }
    button.primary {
        border: none;
        background: var(--main-blue, #5590fc);
        color: #ffffff;
    }
    button.primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
    button.secondary {
        border: solid 1px var(--main-blue, #5590fc);
        background: #ffffff;
        color: var(--main-blue, #5590fc);
    }
    ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    li {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 12px;
        border-radius: 10px;
        background: #f3f8fe;
    }
    .hidden-tag {
        font-size: 12px;
        padding: 2px 8px;
        border-radius: 8px;
        background: #fde3d6;
        margin-inline-start: 8px;
    }
`;

export interface PictureUpload {
    url: string;
}

/**
 * "Add another language": name, writing direction, and letters from a font file (read in the
 * browser with opentype.js) or from pictures (uploaded by the Rust side). Emits
 * `tracing-pictures` with `{files}` when pictures are picked, `tracing-add-language` on
 * submit, and `tracing-action` `{kind: "close"}`.
 */
@customElement("tracing-add-language")
export class TracingAddLanguage extends LitElement {
    static get styles() {
        return [dialogStyles];
    }

    /** Pictures uploaded so far, in order */
    @property({ type: Array })
    pictures: PictureUpload[] = [];

    @property({ type: Boolean })
    uploading: boolean = false;

    @property({ type: Boolean })
    saving: boolean = false;

    @property()
    error: string = "";

    @internalProperty()
    private name: string = "";

    @internalProperty()
    private direction: string = "ltr";

    @internalProperty()
    private source: string = "font";

    @internalProperty()
    private font: FontResult | null = null;

    @internalProperty()
    private fontError: string = "";

    @internalProperty()
    private hasCapitals: boolean = true;

    @internalProperty()
    private labels: string[] = [];

    connectedCallback() {
        super.connectedCallback();
        window.addEventListener("keydown", this.onKey);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener("keydown", this.onKey);
    }

    firstUpdated() {
        (this.shadowRoot?.getElementById("name") as HTMLElement | null)?.focus();
    }

    private onKey = (evt: KeyboardEvent) => {
        if (evt.key === "Escape") emitAction(this, { kind: "close" });
    };

    private async onFont(evt: Event) {
        const input = evt.target as HTMLInputElement;
        const file = input.files && input.files[0];
        this.font = null;
        this.fontError = "";
        if (!file) return;
        if (file.size > MAX_FONT_BYTES) {
            this.fontError = STR_FONT_TOO_LARGE;
            return;
        }
        try {
            const result = readFont(await file.arrayBuffer());
            if (result.glyphs.length === 0) {
                this.fontError = STR_FONT_NO_LETTERS;
            } else {
                this.font = result;
                this.hasCapitals = result.hasBothCases;
                if (result.script === "Hebrew" || result.script === "Arabic") {
                    this.direction = "rtl";
                }
            }
        } catch (_) {
            this.fontError = STR_FONT_UNREADABLE;
        }
    }

    private onPictures(evt: Event) {
        const input = evt.target as HTMLInputElement;
        const files = input.files ? Array.from(input.files) : [];
        if (files.length) {
            this.dispatchEvent(new CustomEvent("tracing-pictures", { detail: { files }, bubbles: true, composed: true }));
        }
        input.value = "";
    }

    private glyphs() {
        if (!this.font) return [];
        if (this.font.hasBothCases && !this.hasCapitals) {
            return this.font.glyphs.filter((g) => g.case === "lower").map((g) => ({ ...g, case: null }));
        }
        return this.font.glyphs;
    }

    private canSubmit(): boolean {
        if (!this.name.trim() || this.saving || this.uploading) return false;
        if (this.source === "font") return this.glyphs().length > 0;
        return this.pictures.length > 0 && this.pictures.every((_, i) => (this.labels[i] || "").trim().length > 0);
    }

    private submit() {
        if (!this.canSubmit()) return;
        const detail =
            this.source === "font"
                ? {
                      name: this.name.trim(),
                      direction: this.direction,
                      source: "font",
                      hasCase: !!(this.font && this.font.hasBothCases && this.hasCapitals),
                      glyphs: this.glyphs(),
                      labels: [],
                  }
                : {
                      name: this.name.trim(),
                      direction: this.direction,
                      source: "pictures",
                      hasCase: false,
                      glyphs: [],
                      labels: this.pictures.map((_, i) => (this.labels[i] || "").trim()),
                  };
        this.dispatchEvent(new CustomEvent("tracing-add-language", { detail, bubbles: true, composed: true }));
    }

    render() {
        const glyphs = this.glyphs();
        return html`
            <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="title">
                <div class="head">
                    <h2 id="title">${STR_ADD_TITLE}</h2>
                    <button class="close" aria-label=${STR_CLOSE} @click=${() => emitAction(this, { kind: "close" })}>✕</button>
                </div>
                <label class="label" for="name">${STR_NAME}</label>
                <input id="name" type="text" maxlength="40" .value=${this.name} @input=${(e: Event) => (this.name = (e.target as HTMLInputElement).value)} />
                <fieldset>
                    <legend>${STR_DIRECTION}</legend>
                    <div class="row">
                        <label><input type="radio" name="dir" .checked=${this.direction === "ltr"} @change=${() => (this.direction = "ltr")} /> ${STR_LTR}</label>
                        <label><input type="radio" name="dir" .checked=${this.direction === "rtl"} @change=${() => (this.direction = "rtl")} /> ${STR_RTL}</label>
                    </div>
                </fieldset>
                <fieldset>
                    <legend>${STR_LETTERS}</legend>
                    <div class="row">
                        <label><input type="radio" name="source" .checked=${this.source === "font"} @change=${() => (this.source = "font")} /> ${STR_SOURCE_FONT}</label>
                        <label
                            ><input type="radio" name="source" .checked=${this.source === "pictures"} @change=${() => (this.source = "pictures")} /> ${STR_SOURCE_PICTURES}</label
                        >
                    </div>
                </fieldset>
                ${this.source === "font"
                    ? html`
                          <label>${STR_FONT_FILE}<br /><input type="file" accept=".ttf,.otf,.woff" @change=${this.onFont} /></label>
                          ${this.fontError ? html`<div class="error" role="alert">${this.fontError}</div>` : ""}
                          ${glyphs.length ? html`<div class="found" role="status">${glyphs.length} ${STR_LETTERS_FOUND}</div>` : ""}
                          ${this.font && this.font.hasBothCases
                              ? html`<fieldset>
                                    <legend>${STR_HAS_CAPITALS}</legend>
                                    <div class="row">
                                        <label><input type="radio" name="caps" .checked=${this.hasCapitals} @change=${() => (this.hasCapitals = true)} /> ${STR_YES}</label>
                                        <label><input type="radio" name="caps" .checked=${!this.hasCapitals} @change=${() => (this.hasCapitals = false)} /> ${STR_NO}</label>
                                    </div>
                                </fieldset>`
                              : ""}
                      `
                    : html`
                          <label>${STR_PICTURES}<br /><input type="file" accept="image/*" multiple @change=${this.onPictures} /></label>
                          ${this.uploading ? html`<div role="status">${STR_UPLOADING}</div>` : ""}
                          <div class="pictures">
                              ${this.pictures.map(
                                  (p, i) => html`<div class="picture">
                                      <img src=${p.url} alt="" />
                                      <input
                                          type="text"
                                          maxlength="20"
                                          aria-label="${STR_LETTER} ${i + 1}"
                                          placeholder=${STR_LETTER}
                                          .value=${this.labels[i] || ""}
                                          @input=${(e: Event) => {
                                              const labels = [...this.labels];
                                              labels[i] = (e.target as HTMLInputElement).value;
                                              this.labels = labels;
                                          }}
                                      />
                                  </div>`,
                              )}
                          </div>
                      `}
                ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : ""}
                <div class="actions">
                    <button-rect kind="outline" color="blue" @click=${() => emitAction(this, { kind: "close" })}>${STR_CANCEL}</button-rect>
                    <button-rect kind="filled" color="blue" ?disabled=${!this.canSubmit()} @click=${() => this.submit()}>${STR_SUBMIT}</button-rect>
                </div>
            </div>
        `;
    }
}

export interface ManagedAlphabet {
    id: string;
    name: string;
    hidden: boolean;
}

/** Admins: every alphabet, with Hide / Unhide. Emits `tracing-action` kinds `hide`, `unhide` (value id) and `close`. */
@customElement("tracing-manage-languages")
export class TracingManageLanguages extends LitElement {
    static get styles() {
        return [dialogStyles];
    }

    @property({ type: Array })
    alphabets: ManagedAlphabet[] = [];

    @property()
    error: string = "";

    connectedCallback() {
        super.connectedCallback();
        window.addEventListener("keydown", this.onKey);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener("keydown", this.onKey);
    }

    firstUpdated() {
        (this.shadowRoot?.querySelector(".close") as HTMLElement | null)?.focus();
    }

    private onKey = (evt: KeyboardEvent) => {
        if (evt.key === "Escape") emitAction(this, { kind: "close" });
    };

    render() {
        return html`
            <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="title">
                <div class="head">
                    <h2 id="title">${STR_MANAGE_TITLE}</h2>
                    <button class="close" aria-label=${STR_CLOSE} @click=${() => emitAction(this, { kind: "close" })}>✕</button>
                </div>
                ${this.alphabets.length === 0 ? html`<div>${STR_NONE_YET}</div>` : ""}
                ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : ""}
                <ul>
                    ${this.alphabets.map(
                        (a) => html`<li>
                            <span>${a.name}${a.hidden ? html`<span class="hidden-tag">${STR_HIDDEN}</span>` : ""}</span>
                            <button-rect kind="outline" color="blue" @click=${() => emitAction(this, { kind: a.hidden ? "unhide" : "hide", value: a.id })}>
                                ${a.hidden ? STR_UNHIDE : STR_HIDE}
                            </button-rect>
                        </li>`,
                    )}
                </ul>
            </div>
        `;
    }
}
