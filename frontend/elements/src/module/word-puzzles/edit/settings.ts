import { LitElement, html, css, customElement, property } from "lit-element";
import { emitAction, fontStyles } from "../shared";

/**
 * The Settings sidebar body. Every control sends `wp-action`:
 * - `direction` (value: across | down | diagonal | backwards, flag)
 * - `shows` (words | pictures | sound), `timer` (off | up | down), `minutes` (number)
 * - `toggle` (value: hints | sound | score, flag)
 * - `input` (keyboard | tiles), `check` (end | type)
 * - Assess & Review JIGs only: `per-play` (number), and `shows` may be `clues`
 * The instructions editor goes in the "instructions" slot at the top.
 */
@customElement("wp-settings")
export class Settings extends LitElement {
    static get styles() {
        return [
            fontStyles,
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                    color: #272727;
                }
                .group {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                .label {
                    font-size: 13px;
                    font-weight: 600;
                    color: #5662a3;
                }
                .dirs {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                }
                .dir {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    height: 36px;
                    padding: 0 10px;
                    border-radius: 12px;
                    border: 1px solid #d3ddea;
                    background: white;
                    font-size: 13px;
                    cursor: pointer;
                }
                .dir.on {
                    border-color: #2565d5;
                    background: #e7f0fe;
                }
                .dir .arrow {
                    font-weight: 700;
                    color: #2565d5;
                }
                input[type="checkbox"] {
                    accent-color: #2565d5;
                }
                .seg {
                    display: flex;
                    border: 1px solid #afcbf4;
                    border-radius: 17px;
                    overflow: hidden;
                    background: white;
                }
                .seg button {
                    flex: 1;
                    height: 34px;
                    border: 0;
                    background: white;
                    color: #5662a3;
                    font-family: inherit;
                    font-size: 13px;
                    padding: 0 8px;
                    cursor: pointer;
                }
                .seg button + button {
                    border-inline-start: 1px solid #d8e7fa;
                }
                .seg button[aria-pressed="true"] {
                    background: #d8e7fa;
                    color: #2040a3;
                    font-weight: 600;
                }
                select {
                    height: 34px;
                    border-radius: 12px;
                    border: 1px solid #afcbf4;
                    padding: 0 10px;
                    font-family: inherit;
                    font-size: 14px;
                    color: #2040a3;
                    background: white;
                }
                .timer {
                    display: grid;
                    grid-template-columns: 1fr auto;
                    gap: 6px;
                }
                .toggles,
                .cross {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    border-top: 1px solid #d8e7fa;
                    padding-top: 12px;
                }
                .toggle {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                    font-size: 14px;
                }
                .toggle input {
                    width: 20px;
                    height: 20px;
                    flex: none;
                }
                .cross-title {
                    font-size: 13px;
                    font-weight: 700;
                    color: #2040a3;
                }
                .score-note {
                    background: #e7f0fe;
                    border-radius: 14px;
                    padding: 10px 12px;
                    font-size: 12px;
                    line-height: 1.5;
                }
                .score-note strong {
                    color: #2040a3;
                }
                .stepper {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .stepper button {
                    width: 34px;
                    height: 34px;
                    border-radius: 50%;
                    border: 1px solid #afcbf4;
                    background: white;
                    color: #2565d5;
                    font-family: inherit;
                    font-size: 18px;
                    line-height: 1;
                    cursor: pointer;
                }
                .stepper button:disabled {
                    opacity: 0.4;
                    cursor: default;
                }
                .stepper .value {
                    min-width: 32px;
                    text-align: center;
                    font-size: 16px;
                    font-weight: 600;
                    color: #2040a3;
                }
                .help {
                    font-size: 12px;
                    color: #606060;
                    line-height: 1.4;
                }
            `,
        ];
    }

    @property({ type: Boolean }) across = true;
    @property({ type: Boolean }) down = true;
    @property({ type: Boolean }) diagonal = true;
    @property({ type: Boolean }) backwards = false;
    @property() shows: string = "words";
    @property() timer: string = "off";
    @property({ type: Number }) minutes = 3;
    @property({ type: Boolean }) hints = true;
    @property({ type: Boolean }) sound = true;
    @property({ type: Boolean }) score = true;
    @property() input: string = "keyboard";
    @property() check: string = "end";
    /** Assess & Review JIGs: the questions-per-play stepper and the Clues option show */
    @property({ type: Boolean }) assessReview = false;
    @property({ type: Number }) perPlay = 0;
    @property({ type: Number }) perPlayMin = 0;
    @property({ type: Number }) perPlayMax = 0;
    @property({ type: Number }) perPlayStep = 1;
    @property() perPlayLabel = "Questions per play";
    @property() perPlayHelp = "";

    updated() {
        const timer = this.shadowRoot?.querySelector<HTMLSelectElement>("#timer");
        if (timer && timer.value !== this.timer) timer.value = this.timer;
    }

    private dirControl(value: string, arrow: string, label: string, on: boolean) {
        // at least one of across, down and diagonal stays on
        const main = [this.across, this.down, this.diagonal].filter(Boolean).length;
        const locked = on && value !== "backwards" && main <= 1;
        return html`<label class="dir ${on ? "on" : ""}">
            <input
                type="checkbox"
                .checked=${on}
                ?disabled=${locked}
                @change=${(e: Event) =>
                    emitAction(this, {
                        kind: "direction",
                        value,
                        flag: (e.target as HTMLInputElement).checked,
                    })}
            /><span class="arrow" aria-hidden="true">${arrow}</span>${label}
        </label>`;
    }

    private seg(kind: string, value: string, options: Array<[string, string]>, label: string) {
        return html`<div class="seg" role="group" aria-label=${label}>
            ${options.map(
                ([v, l]) => html`<button
                    type="button"
                    aria-pressed=${value === v ? "true" : "false"}
                    @click=${() => emitAction(this, { kind, value: v })}
                >
                    ${l}
                </button>`
            )}
        </div>`;
    }

    private toggle(value: string, label: string, on: boolean) {
        return html`<label class="toggle"
            >${label}<input
                type="checkbox"
                .checked=${on}
                @change=${(e: Event) =>
                    emitAction(this, {
                        kind: "toggle",
                        value,
                        flag: (e.target as HTMLInputElement).checked,
                    })}
        /></label>`;
    }

    private perPlayStepper() {
        const step = this.perPlayStep || 1;
        const set = (n: number) => emitAction(this, { kind: "per-play", number: n });
        return html`<div class="group">
            <span class="label" id="per-play-label">${this.perPlayLabel}</span>
            <div class="stepper" role="group" aria-labelledby="per-play-label">
                <button
                    type="button"
                    aria-label="Fewer"
                    ?disabled=${this.perPlay - step < this.perPlayMin}
                    @click=${() => set(this.perPlay - step)}
                >
                    −
                </button>
                <span class="value" aria-live="polite">${this.perPlay}</span>
                <button
                    type="button"
                    aria-label="More"
                    ?disabled=${this.perPlay + step > this.perPlayMax}
                    @click=${() => set(this.perPlay + step)}
                >
                    +
                </button>
            </div>
            ${this.perPlayHelp ? html`<span class="help">${this.perPlayHelp}</span>` : ""}
        </div>`;
    }

    render() {
        const shows: Array<[string, string]> = [
            ["words", "Words"],
            ["pictures", "Pictures"],
            ["sound", "Sound only"],
        ];
        if (this.assessReview) shows.push(["clues", "Clues"]);
        return html`
            <slot name="instructions"></slot>
            ${this.assessReview ? this.perPlayStepper() : ""}
            <div class="group">
                <span class="label">Words can run</span>
                <div class="dirs">
                    ${this.dirControl("across", "→", "Across", this.across)}
                    ${this.dirControl("down", "↓", "Down", this.down)}
                    ${this.dirControl("diagonal", "↘", "Diagonal", this.diagonal)}
                    ${this.dirControl("backwards", "←", "Backwards", this.backwards)}
                </div>
            </div>
            <div class="group">
                <span class="label">Word list shows</span>
                ${this.seg("shows", this.shows, shows, "Word list shows")}
            </div>
            <div class="group">
                <label class="label" for="timer">Timer</label>
                <div class="timer">
                    <select
                        id="timer"
                        @change=${(e: Event) =>
                            emitAction(this, {
                                kind: "timer",
                                value: (e.target as HTMLSelectElement).value,
                            })}
                    >
                        <option value="off" ?selected=${this.timer === "off"}>Off</option>
                        <option value="up" ?selected=${this.timer === "up"}>Count up</option>
                        <option value="down" ?selected=${this.timer === "down"}>Count down</option>
                    </select>
                    ${this.timer === "down"
                        ? html`<select
                              aria-label="Minutes"
                              @change=${(e: Event) =>
                                  emitAction(this, {
                                      kind: "minutes",
                                      number: Number((e.target as HTMLSelectElement).value),
                                  })}
                          >
                              ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
                                  (m) => html`<option value=${m} ?selected=${this.minutes === m}>
                                      ${m} min
                                  </option>`
                              )}
                          </select>`
                        : ""}
                </div>
            </div>
            <div class="toggles">
                ${this.toggle("hints", "Allow hints (flash the first letter)", this.hints)}
                ${this.toggle("sound", "Play the word's sound when it's found", this.sound)}
                ${this.toggle("score", "Show score to student", this.score)}
            </div>
            <div class="cross">
                <span class="cross-title">Crossword only</span>
                <div class="group">
                    <span class="label">Students type with</span>
                    ${this.seg(
                        "input",
                        this.input,
                        [
                            ["keyboard", "Keyboard"],
                            ["tiles", "Letter tiles"],
                        ],
                        "Students type with"
                    )}
                </div>
                <div class="group">
                    <span class="label">Check answers</span>
                    ${this.seg(
                        "check",
                        this.check,
                        [
                            ["type", "As they type"],
                            ["end", "At the end"],
                        ],
                        "Check answers"
                    )}
                </div>
            </div>
            <div class="score-note">
                <strong>How the score works:</strong> words found ÷ all words, minus 5% for each
                hint. Students can play again; their best score is kept.
            </div>
        `;
    }
}
