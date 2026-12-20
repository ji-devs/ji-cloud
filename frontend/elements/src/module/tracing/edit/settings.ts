import { LitElement, html, css, customElement, property } from "lit-element";
import { emitAction } from "./action";

const STR_PASSING = "Passing score";
const STR_STRICT = "How strict";
const STR_GENTLE = "Gentle";
const STR_MEDIUM = "Medium";
const STR_STRICT_STRICT = "Strict";
const STR_ATTEMPTS = "Attempts";
const STR_UNLIMITED = "Unlimited";
const STR_OOO = "If a stroke is out of order";
const STR_OOO_STOP = "Stop and show where to start";
const STR_OOO_CONTINUE = "Let them go on, lose points";
const STR_SHOW_START = "Show where to start";
const STR_SHOW_SCORE = "Show score to student";
const STR_PICK_COLOR = "Student picks pencil color";
const STR_UNLOCK = "Unlock fun cursors after a passing try";
const STR_NOTE_TITLE = "How the score works";
const STR_NOTE = "The score is how much of the line stayed inside the lines, times how many strokes were drawn in the right order and direction. A try is scored once every stroke is finished, and the best try is kept.";

/**
 * Step 3 settings. Emits `tracing-action` with kinds `passing` (number), `strictness`
 * (gentle|medium|strict), `attempts` (unlimited|1|3), `out-of-order` (stop|continue),
 * `toggle` (value = key, flag) and `try`.
 */
@customElement("tracing-settings")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 22px;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                    font-size: 14px;
                }
                fieldset {
                    border: none;
                    padding: 0;
                    margin: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                legend,
                .label {
                    font-size: 16px;
                    font-weight: 600;
                    padding: 0;
                    margin-bottom: 8px;
                }
                .segmented {
                    display: flex;
                    gap: 6px;
                    flex-wrap: wrap;
                }
                .segmented label {
                    padding: 6px 14px;
                    border-radius: 16px;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    cursor: pointer;
                }
                .segmented label.on {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                .segmented input,
                .options input {
                    margin: 0 6px 0 0;
                }
                .segmented input {
                    position: absolute;
                    opacity: 0;
                    width: 1px;
                    height: 1px;
                }
                .segmented input:focus-visible + span {
                    outline: 2px solid var(--dark-blue-4, #5662a3);
                    outline-offset: 4px;
                }
                .options label {
                    display: flex;
                    align-items: center;
                    cursor: pointer;
                }
                .passing {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                .passing-row {
                    display: flex;
                    justify-content: space-between;
                    font-size: 16px;
                    font-weight: 600;
                }
                input[type="range"] {
                    width: 100%;
                }
                .toggle {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    cursor: pointer;
                }
                .toggle input {
                    width: 40px;
                    height: 22px;
                    accent-color: var(--main-blue, #5590fc);
                }
                .note {
                    padding: 14px 16px;
                    border-radius: 12px;
                    background: #f3f8fe;
                    border: solid 1px #d5e4ff;
                    line-height: 1.5;
                }
                .note strong {
                    display: block;
                    margin-bottom: 4px;
                }
                .try {
                    align-self: flex-start;
                }
            `,
        ];
    }

    @property({ type: Number })
    passing: number = 70;

    @property()
    strictness: string = "medium";

    @property()
    attempts: string = "unlimited";

    @property()
    outOfOrder: string = "stop";

    @property({ type: Boolean })
    showStart: boolean = true;

    @property({ type: Boolean })
    showScore: boolean = true;

    @property({ type: Boolean })
    studentPicksColor: boolean = true;

    @property({ type: Boolean })
    unlockCursors: boolean = true;

    private segmented(name: string, legend: string, current: string, options: [string, string][]) {
        return html`
            <fieldset>
                <legend>${legend}</legend>
                <div class="segmented">
                    ${options.map(
                        ([value, label]) => html`<label class=${current === value ? "on" : ""}>
                            <input type="radio" name=${name} .checked=${current === value} @change=${() => emitAction(this, { kind: name, value })} /><span
                                >${label}</span
                            >
                        </label>`,
                    )}
                </div>
            </fieldset>
        `;
    }

    private toggle(key: string, label: string, value: boolean) {
        return html`<label class="toggle"
            ><span>${label}</span
            ><input type="checkbox" role="switch" .checked=${value} @change=${(e: Event) => emitAction(this, { kind: "toggle", value: key, flag: (e.target as HTMLInputElement).checked })}
        /></label>`;
    }

    render() {
        return html`
            <label class="passing">
                <span class="passing-row"><span>${STR_PASSING}</span><span>${this.passing}%</span></span>
                <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    .value=${`${this.passing}`}
                    @input=${(e: Event) => emitAction(this, { kind: "passing", number: Number((e.target as HTMLInputElement).value) })}
                />
            </label>
            ${this.segmented("strictness", STR_STRICT, this.strictness, [
                ["gentle", STR_GENTLE],
                ["medium", STR_MEDIUM],
                ["strict", STR_STRICT_STRICT],
            ])}
            ${this.segmented("attempts", STR_ATTEMPTS, this.attempts, [
                ["unlimited", STR_UNLIMITED],
                ["1", "1"],
                ["3", "3"],
            ])}
            <fieldset class="options">
                <legend>${STR_OOO}</legend>
                <label
                    ><input type="radio" name="ooo" .checked=${this.outOfOrder === "stop"} @change=${() => emitAction(this, { kind: "out-of-order", value: "stop" })} />${STR_OOO_STOP}</label
                >
                <label
                    ><input type="radio" name="ooo" .checked=${this.outOfOrder === "continue"} @change=${() => emitAction(this, { kind: "out-of-order", value: "continue" })} />${STR_OOO_CONTINUE}</label
                >
            </fieldset>
            <fieldset>
                ${this.toggle("show_start", STR_SHOW_START, this.showStart)} ${this.toggle("show_score", STR_SHOW_SCORE, this.showScore)}
                ${this.toggle("student_picks_color", STR_PICK_COLOR, this.studentPicksColor)}
                ${this.toggle("unlock_cursors", STR_UNLOCK, this.unlockCursors)}
            </fieldset>
            <div class="note">
                <strong>${STR_NOTE_TITLE}</strong>
                ${STR_NOTE}
            </div>
            <slot></slot>
        `;
    }
}
