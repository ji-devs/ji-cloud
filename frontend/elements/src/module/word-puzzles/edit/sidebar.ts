import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { repeat } from "lit-html/directives/repeat";
import {
    closeIcon,
    emitAction,
    fontStyles,
    micIcon,
    pictureIcon,
    refreshIcon,
    sparkleIcon,
} from "../shared";

const controlStyles = css`
    input,
    select,
    button {
        font-family: inherit;
    }
    select,
    input[type="text"] {
        height: 32px;
        border-radius: 10px;
        border: 1px solid #afcbf4;
        padding: 0 8px;
        font-size: 13px;
        color: #2040a3;
        background: white;
        min-width: 0;
        box-sizing: border-box;
    }
    .icon-btn {
        width: 26px;
        height: 26px;
        flex: none;
        border-radius: 8px;
        border: 1px solid #d3ddea;
        background: white;
        color: #798b96;
        display: grid;
        place-content: center;
        cursor: pointer;
        padding: 0;
    }
    .icon-btn.on {
        border-color: #2565d5;
        background: #e7f0fe;
        color: #2565d5;
    }
    .label {
        font-size: 13px;
        font-weight: 600;
        color: #5662a3;
    }
    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
    }
`;

/** The Content sidebar: a fixed top (mode control, tabs), a scrolling body, a fixed bottom. */
@customElement("wp-sidebar-layout")
export class SidebarLayout extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    height: 100%;
                    min-height: 0;
                    color: #272727;
                }
                .top {
                    padding: 8px 16px 0;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                .body {
                    flex: 1;
                    min-height: 0;
                    overflow-y: auto;
                    padding: 10px 16px 12px;
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                }
                .bottom {
                    padding: 16px;
                    border-top: 1px solid #afcbf4;
                    display: flex;
                    justify-content: center;
                    gap: 8px;
                }
                .bottom:not(.has) {
                    display: none;
                }
            `,
        ];
    }

    private hasBottom = false;

    render() {
        return html`
            <div class="top"><slot name="top"></slot></div>
            <div class="body"><slot></slot></div>
            <div class="bottom ${this.hasBottom ? "has" : ""}">
                <slot
                    name="bottom"
                    @slotchange=${(e: Event) => {
                        this.hasBottom =
                            (e.target as HTMLSlotElement).assignedElements().length > 0;
                        this.requestUpdate();
                    }}
                ></slot>
            </div>
        `;
    }
}

/** A two-option segmented control: Word search | Crossword, or Words | Clues. */
@customElement("wp-segmented")
export class Segmented extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    border: 1px solid #afcbf4;
                    border-radius: 17px;
                    overflow: hidden;
                    background: white;
                }
                :host([tabs]) {
                    border-radius: 10px;
                }
                button {
                    flex: 1;
                    height: 34px;
                    border: 0;
                    background: white;
                    color: #5662a3;
                    font-family: inherit;
                    font-size: 13px;
                    font-weight: 400;
                    padding: 0 8px;
                    cursor: pointer;
                }
                button + button {
                    border-inline-start: 1px solid #d8e7fa;
                }
                button[aria-pressed="true"],
                button[aria-selected="true"] {
                    background: #d8e7fa;
                    color: #2040a3;
                    font-weight: 600;
                }
                button.tagged {
                    height: auto;
                    min-height: 34px;
                    padding: 4px 8px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 2px;
                }
                .tag {
                    display: inline-block;
                    background: #ffe13c;
                    color: #272727;
                    border-radius: 6px;
                    padding: 1px 6px;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 0.02em;
                    white-space: nowrap;
                }
            `,
        ];
    }

    /** value and label pairs, each with an optional small yellow tag (e.g. the AI's pick) */
    @property({ type: Array })
    options: Array<{ value: string; label: string; tag?: string }> = [];

    @property()
    value: string = "";

    /** the action kind sent with the chosen value */
    @property()
    kind: string = "mode";

    @property()
    label: string = "";

    /** render as tabs (role tablist) */
    @property({ type: Boolean, reflect: true })
    tabs: boolean = false;

    render() {
        return html`<div
            style="display: contents"
            role=${this.tabs ? "tablist" : "group"}
            aria-label=${this.label}
        >
            ${this.options.map(
                (o) => html`<button
                    type="button"
                    role=${this.tabs ? "tab" : "button"}
                    aria-pressed=${this.tabs ? nothing : this.value === o.value ? "true" : "false"}
                    aria-selected=${this.tabs ? (this.value === o.value ? "true" : "false") : nothing}
                    class=${o.tag ? "tagged" : ""}
                    @click=${() => emitAction(this, { kind: this.kind, value: o.value })}
                >
                    ${o.label}${o.tag ? html`<span class="tag">${o.tag}</span>` : nothing}
                </button>`
            )}
        </div>`;
    }
}

/** "What is this about?": topic, age, language and number of words. */
@customElement("wp-topic-box")
export class TopicBox extends LitElement {
    static get styles() {
        return [
            fontStyles,
            controlStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    background: #f3f8fe;
                    border: 1px solid #d8e7fa;
                    border-radius: 12px;
                    padding: 10px;
                }
                .title {
                    font-size: 14px;
                    font-weight: 700;
                    color: #2040a3;
                }
                input.topic {
                    font-size: 14px;
                    color: #272727;
                    padding: 0 10px;
                }
                input.topic:focus {
                    border: 2px solid #2565d5;
                    outline: none;
                }
                .two {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                }
                .two select {
                    width: 100%;
                }
                .count {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    font-size: 13px;
                }
                .count select {
                    width: 92px;
                }
            `,
        ];
    }

    @property()
    topic: string = "";

    @property()
    age: string = "7-9";

    @property()
    language: string = "en";

    @property({ type: Number })
    count: number = 8;

    @property({ type: Number })
    maxLength: number = 60;

    updated() {
        // a declined change (e.g. "Keep my words") reverts the value: show it
        const selects = this.shadowRoot?.querySelectorAll("select") ?? [];
        const values = [this.age, this.language, String(this.count)];
        selects.forEach((select, i) => {
            if (values[i] !== undefined && select.value !== values[i]) select.value = values[i];
        });
    }

    private commit(input: HTMLInputElement) {
        emitAction(this, { kind: "topic", value: input.value });
    }

    render() {
        return html`
            <span class="title" id="t">What is this about?</span>
            <input
                class="topic"
                type="text"
                aria-labelledby="t"
                placeholder="Topic, e.g. Shabbat table"
                dir="auto"
                maxlength=${this.maxLength}
                .value=${this.topic}
                @input=${(e: Event) =>
                    emitAction(this, {
                        kind: "topic-input",
                        value: (e.target as HTMLInputElement).value,
                    })}
                @change=${(e: Event) => this.commit(e.target as HTMLInputElement)}
                @keydown=${(e: KeyboardEvent) => {
                    if (e.key === "Enter") this.commit(e.target as HTMLInputElement);
                }}
            />
            <div class="two">
                <select
                    aria-label="Age or level"
                    @change=${(e: Event) =>
                        emitAction(this, { kind: "age", value: (e.target as HTMLSelectElement).value })}
                >
                    ${[
                        ["4-6", "Ages 4–6"],
                        ["7-9", "Ages 7–9"],
                        ["10-13", "Ages 10–13"],
                    ].map(
                        ([v, l]) => html`<option value=${v} ?selected=${this.age === v}>${l}</option>`
                    )}
                </select>
                <select
                    aria-label="Language"
                    @change=${(e: Event) =>
                        emitAction(this, {
                            kind: "language",
                            value: (e.target as HTMLSelectElement).value,
                        })}
                >
                    <option value="en" ?selected=${this.language === "en"}>English</option>
                    <option value="he" ?selected=${this.language === "he"}>Hebrew</option>
                </select>
            </div>
            <div class="count">
                <label for="n">Number of words</label>
                <select
                    id="n"
                    @change=${(e: Event) =>
                        emitAction(this, {
                            kind: "count",
                            number: Number((e.target as HTMLSelectElement).value),
                        })}
                >
                    ${[6, 8, 10, 12].map(
                        (n) => html`<option value=${n} ?selected=${this.count === n}>${n}</option>`
                    )}
                </select>
            </div>
        `;
    }
}

/**
 * A coloured note: purple (suggestions), yellow (unplaced words), red (problems), blue (info).
 * Optional close button and suggestion buttons.
 */
@customElement("wp-note")
export class Note extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    border-radius: 12px;
                    padding: 10px 12px;
                    font-size: 13px;
                    line-height: 1.45;
                    color: #272727;
                    position: relative;
                }
                :host([color="purple"]) {
                    background: #f3eefe;
                }
                :host([color="yellow"]) {
                    background: #fffde6;
                    border: 1px solid #ffe13c;
                }
                :host([color="red"]) {
                    background: #fff1f0;
                    border: 1px solid #f87171;
                }
                :host([color="blue"]) {
                    background: #e7f0fe;
                    border-radius: 14px;
                    font-size: 12px;
                    line-height: 1.5;
                }
                .text {
                    padding-inline-end: 18px;
                }
                ::slotted(strong),
                .heading {
                    font-weight: 700;
                }
                :host([color="purple"]) ::slotted(strong) {
                    color: #6d28d9;
                }
                .heading {
                    color: #2040a3;
                }
                :host([color="red"]) .heading {
                    color: #b91c1c;
                }
                .close {
                    position: absolute;
                    top: 6px;
                    inset-inline-end: 6px;
                    width: 22px;
                    height: 22px;
                    border: 0;
                    background: none;
                    color: #6d28d9;
                    cursor: pointer;
                    display: grid;
                    place-content: center;
                    padding: 0;
                }
                .buttons {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                }
                .buttons button {
                    height: 30px;
                    padding: 0 12px;
                    border-radius: 15px;
                    font-family: inherit;
                    font-size: 13px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    cursor: pointer;
                    color: #6d28d9;
                    background: none;
                    border: 0;
                }
                .buttons button.primary {
                    border: 1px solid #7c3aed;
                    background: white;
                }
                .buttons button:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                .shimmer {
                    animation: pulse 1.2s ease-in-out infinite;
                }
                @keyframes pulse {
                    50% {
                        opacity: 0.55;
                    }
                }
            `,
        ];
    }

    @property({ reflect: true })
    color: "purple" | "yellow" | "red" | "blue" = "purple";

    @property()
    heading: string = "";

    @property({ type: Boolean })
    closeable: boolean = false;

    @property({ type: Boolean })
    loading: boolean = false;

    @property({ type: Boolean })
    newList: boolean = false;

    @property({ type: Boolean })
    addMore: boolean = false;

    @property({ type: Boolean })
    addMoreDisabled: boolean = false;

    @property()
    addMoreLabel: string = "Add 4 more";

    render() {
        return html`
            ${this.heading ? html`<span class="heading">${this.heading}</span>` : nothing}
            <span class="text ${this.loading ? "shimmer" : ""}" role="status"><slot></slot></span>
            ${this.closeable
                ? html`<button
                      type="button"
                      class="close"
                      aria-label="Close"
                      @click=${() => emitAction(this, { kind: "note-close" })}
                  >
                      ${closeIcon()}
                  </button>`
                : nothing}
            ${this.newList || this.addMore
                ? html`<div class="buttons">
                      ${this.newList
                          ? html`<button
                                type="button"
                                class="primary"
                                @click=${() => emitAction(this, { kind: "new-list" })}
                            >
                                ${refreshIcon(14)}New list
                            </button>`
                          : nothing}
                      ${this.addMore
                          ? html`<button
                                type="button"
                                ?disabled=${this.addMoreDisabled}
                                @click=${() => emitAction(this, { kind: "add-more" })}
                            >
                                ${sparkleIcon()}${this.addMoreLabel}
                            </button>`
                          : nothing}
                  </div>`
                : nothing}
        `;
    }
}

export interface WordRow {
    id: string;
    text: string;
    /** a suggested word not yet edited: tinted purple */
    suggested: boolean;
    error?: string;
    hasImage: boolean;
    hasAudio: boolean;
    selected: boolean;
}

/** "Your words (N)" and the editable word rows. */
@customElement("wp-word-rows")
export class WordRows extends LitElement {
    static get styles() {
        return [
            fontStyles,
            controlStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                }
                .hint {
                    font-size: 12px;
                    color: #606060;
                    white-space: nowrap;
                }
                .more {
                    border: 0;
                    background: none;
                    padding: 0;
                    color: #6d28d9;
                    font-size: 12px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    cursor: pointer;
                    white-space: nowrap;
                }
                .more:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                ol {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                li {
                    display: flex;
                    flex-direction: column;
                    border-radius: 10px;
                    padding: 2px 4px 2px 2px;
                    cursor: pointer;
                }
                .line {
                    display: flex;
                    align-items: center;
                    gap: 5px;
                }
                li.suggested {
                    background: #f6f2ff;
                }
                li.selected {
                    background: #e7f0fe;
                    box-shadow: 0 0 0 2px #2565d5;
                }
                li.error {
                    background: #fff1f0;
                }
                .num {
                    width: 16px;
                    font-size: 12px;
                    color: #606060;
                    text-align: end;
                    flex: none;
                }
                input[type="text"] {
                    flex: 1;
                    width: 100%;
                    height: 28px;
                    border-radius: 8px;
                    font-size: 14px;
                    color: #272727;
                }
                li.suggested input {
                    border-color: #c4b5fd;
                }
                li.error input {
                    border-color: #dc2626;
                }
                .remove {
                    width: 24px;
                    height: 26px;
                    border: 0;
                    background: none;
                    color: #606060;
                    display: grid;
                    place-content: center;
                    cursor: pointer;
                    padding: 0;
                    flex: none;
                }
                .reason {
                    font-size: 11px;
                    color: #b91c1c;
                    padding: 2px 0 2px 22px;
                }
                .placeholder {
                    height: 32px;
                    border-radius: 10px;
                    background: linear-gradient(90deg, #f1ecfe 25%, #e4dafd 50%, #f1ecfe 75%);
                    background-size: 200% 100%;
                    animation: shimmer 1.2s linear infinite;
                }
                @keyframes shimmer {
                    from {
                        background-position: 200% 0;
                    }
                    to {
                        background-position: 0 0;
                    }
                }
            `,
        ];
    }

    @property({ type: Array })
    rows: Array<WordRow> = [];

    @property({ type: Boolean })
    loading: boolean = false;

    /** show "Suggest more words" instead of the hint */
    @property({ type: Boolean })
    suggestMore: boolean = false;

    @property({ type: Boolean })
    suggestMoreDisabled: boolean = false;

    @property()
    hint: string = "Pictures and sounds next";

    private act(kind: string, index: number, value?: string) {
        emitAction(this, { kind, index, value });
    }

    render() {
        return html`
            <header>
                <span class="label">Your words (${this.rows.length})</span>
                ${this.suggestMore
                    ? html`<button
                          type="button"
                          class="more"
                          ?disabled=${this.suggestMoreDisabled}
                          @click=${() => emitAction(this, { kind: "add-more" })}
                      >
                          ${sparkleIcon(12)}Suggest more words
                      </button>`
                    : html`<span class="hint">${this.hint}</span>`}
            </header>
            <ol aria-label="Your words">
                ${repeat(
                    this.rows,
                    (row) => row.id,
                    (row, i) => html`<li
                        class="${row.suggested ? "suggested" : ""} ${row.selected ? "selected" : ""} ${row.error ? "error" : ""}"
                        @click=${() => this.act("select", i)}
                    >
                        <div class="line">
                            <span class="num" aria-hidden="true">${i + 1}</span>
                            <input
                                type="text"
                                dir="auto"
                                aria-label="Word ${i + 1}"
                                aria-invalid=${row.error ? "true" : "false"}
                                .value=${row.text}
                                @focus=${() => this.act("select", i)}
                                @input=${(e: Event) =>
                                    this.act("word-input", i, (e.target as HTMLInputElement).value)}
                                @change=${(e: Event) =>
                                    this.act("word-commit", i, (e.target as HTMLInputElement).value)}
                                @keydown=${(e: KeyboardEvent) => {
                                    if (e.key === "Enter")
                                        (e.target as HTMLInputElement).blur();
                                }}
                            />
                            <button
                                type="button"
                                class="icon-btn ${row.hasImage ? "on" : ""}"
                                aria-label="Picture for word ${i + 1}${row.hasImage ? " (added)" : ""}"
                                @click=${(e: Event) => {
                                    e.stopPropagation();
                                    this.act("picture", i);
                                }}
                            >
                                ${pictureIcon()}
                            </button>
                            <button
                                type="button"
                                class="icon-btn ${row.hasAudio ? "on" : ""}"
                                aria-label="Sound for word ${i + 1}${row.hasAudio ? " (added)" : ""}"
                                @click=${(e: Event) => {
                                    e.stopPropagation();
                                    this.act("sound", i);
                                }}
                            >
                                ${micIcon()}
                            </button>
                            <button
                                type="button"
                                class="remove"
                                aria-label="Remove ${row.text || `word ${i + 1}`}"
                                @click=${(e: Event) => {
                                    e.stopPropagation();
                                    this.act("remove", i);
                                }}
                            >
                                ${closeIcon()}
                            </button>
                        </div>
                        ${row.error ? html`<span class="reason">${row.error}</span>` : nothing}
                    </li>`
                )}
                ${this.loading
                    ? [0, 1, 2].map(() => html`<li aria-hidden="true"><div class="placeholder"></div></li>`)
                    : nothing}
            </ol>
        `;
    }
}

export interface BankWordRow {
    /** the answer */
    text: string;
    /** its clue: the bank's question */
    clue: string;
}

/**
 * Assess & Review JIGs: the word list, read-only. Each answer with its clue (the question from
 * the JIG's bank); the words are edited in the bank, so there are no controls.
 */
@customElement("wp-bank-words")
export class BankWords extends LitElement {
    static get styles() {
        return [
            fontStyles,
            controlStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                ol {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                li {
                    display: flex;
                    gap: 6px;
                    border: 1px solid #d3ddea;
                    border-radius: 10px;
                    background: white;
                    padding: 6px 8px 6px 4px;
                }
                .num {
                    width: 16px;
                    font-size: 12px;
                    color: #606060;
                    text-align: end;
                    flex: none;
                    padding-top: 1px;
                }
                .body {
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    min-width: 0;
                }
                .word {
                    font-size: 14px;
                    font-weight: 600;
                    color: #272727;
                    overflow-wrap: anywhere;
                }
                .clue {
                    font-size: 12px;
                    line-height: 1.4;
                    color: #606060;
                    overflow-wrap: anywhere;
                }
            `,
        ];
    }

    @property({ type: Array })
    rows: Array<BankWordRow> = [];

    @property()
    label: string = "";

    render() {
        return html`
            <span class="label">${this.label}</span>
            <ol aria-label=${this.label}>
                ${this.rows.map(
                    (row, i) => html`<li>
                        <span class="num" aria-hidden="true">${i + 1}</span>
                        <div class="body">
                            <span class="word" dir="auto">${row.text}</span>
                            ${row.clue
                                ? html`<span class="clue" dir="auto">${row.clue}</span>`
                                : nothing}
                        </div>
                    </li>`
                )}
            </ol>
        `;
    }
}

export interface ClueRow {
    id: string;
    number: number;
    /** "→", "↓" or "←" */
    arrow: string;
    direction: string;
    word: string;
    edited: boolean;
    clue: string;
    hasImage: boolean;
    hasAudio: boolean;
    selected: boolean;
    loading: boolean;
}

/** One card per placed crossword word: number, word, tag, picture and spoken clue, clue text. */
@customElement("wp-clue-rows")
export class ClueRows extends LitElement {
    static get styles() {
        return [
            fontStyles,
            controlStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                header {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                }
                .hint {
                    font-size: 12px;
                    color: #606060;
                }
                ol {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                li {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    background: white;
                    border: 1px solid #d3ddea;
                    border-radius: 12px;
                    padding: 8px 10px;
                }
                li.selected {
                    box-shadow: 0 0 0 2px #2565d5;
                }
                .top,
                .bottom {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                .num {
                    font-size: 13px;
                    font-weight: 700;
                    color: #5662a3;
                    white-space: nowrap;
                }
                .word {
                    flex: 1;
                    font-size: 14px;
                    font-weight: 700;
                    color: #192150;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .tag {
                    font-size: 10px;
                    font-weight: 600;
                    border-radius: 9px;
                    padding: 0 5px;
                    color: #6d28d9;
                    background: #f3eefe;
                    border: 1px solid #c4b5fd;
                }
                .tag.edited {
                    color: #1f7a42;
                    background: #f0fcf5;
                    border-color: #9cddb2;
                }
                .icon-btn {
                    width: 30px;
                    height: 30px;
                }
                input[type="text"] {
                    flex: 1;
                    width: 100%;
                    height: 30px;
                    border-radius: 8px;
                    font-size: 13px;
                    color: #272727;
                }
                li.edited input {
                    border-color: #9cddb2;
                }
                .refresh {
                    color: #5662a3;
                }
                .refresh:disabled {
                    opacity: 0.4;
                    cursor: default;
                }
                .refresh.spin svg {
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    to {
                        transform: rotate(360deg);
                    }
                }
            `,
        ];
    }

    @property({ type: Array })
    rows: Array<ClueRow> = [];

    /** show the ↻ buttons (suggestions available) */
    @property({ type: Boolean })
    refresh: boolean = true;

    private act(kind: string, index: number, value?: string) {
        emitAction(this, { kind, index, value });
    }

    render() {
        return html`
            <header>
                <span class="label">Clues (${this.rows.length} in the grid)</span>
                <span class="hint">Text, picture or sound</span>
            </header>
            <ol aria-label="Clues">
                ${repeat(
                    this.rows,
                    (row) => row.id,
                    (row, i) => html`<li class="${row.selected ? "selected" : ""} ${row.edited ? "edited" : ""}">
                        <div class="top">
                            <span class="num" aria-label="${row.number} ${row.direction}">${row.number} ${row.arrow}</span>
                            <span class="word" dir="auto">${row.word}</span>
                            <span class="tag ${row.edited ? "edited" : ""}">${row.edited ? "Edited" : "Suggested"}</span>
                            <button
                                type="button"
                                class="icon-btn ${row.hasImage ? "on" : ""}"
                                aria-label="Picture clue for ${row.word}"
                                @click=${() => this.act("clue-picture", i)}
                            >
                                ${pictureIcon()}
                            </button>
                            <button
                                type="button"
                                class="icon-btn ${row.hasAudio ? "on" : ""}"
                                aria-label="Spoken clue for ${row.word}"
                                @click=${() => this.act("clue-sound", i)}
                            >
                                ${micIcon()}
                            </button>
                        </div>
                        <div class="bottom">
                            <input
                                type="text"
                                dir="auto"
                                maxlength="80"
                                aria-label="Clue for ${row.word}"
                                .value=${row.clue}
                                @focus=${() => this.act("clue-select", i)}
                                @input=${(e: Event) =>
                                    this.act("clue-input", i, (e.target as HTMLInputElement).value)}
                                @change=${(e: Event) =>
                                    this.act("clue-commit", i, (e.target as HTMLInputElement).value)}
                            />
                            ${this.refresh
                                ? html`<button
                                      type="button"
                                      class="icon-btn refresh ${row.loading ? "spin" : ""}"
                                      ?disabled=${row.loading}
                                      aria-label="Suggest a different clue for ${row.word}"
                                      @click=${() => this.act("clue-refresh", i)}
                                  >
                                      ${refreshIcon()}
                                  </button>`
                                : nothing}
                        </div>
                    </li>`
                )}
            </ol>
        `;
    }
}

/** A headed section under the word list: the selected word's sound or picture. */
@customElement("wp-panel-section")
export class PanelSection extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .heading {
                    font-size: 13px;
                    font-weight: 600;
                    color: #5662a3;
                }
            `,
        ];
    }

    @property()
    heading: string = "";

    render() {
        return html`<span class="heading">${this.heading}</span><slot></slot>`;
    }
}
