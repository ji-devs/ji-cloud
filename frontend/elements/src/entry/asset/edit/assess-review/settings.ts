import { mediaUi } from "@utils/path";
import { LitElement, html, css, customElement, property } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars } from "@elements/entry/asset/ai-creator/styles";

export interface ExampleActivity {
    label: string;
    /** Question numbers dealt (all of them) */
    questions: Array<number>;
}

/**
 * AR8: the Assess & Review settings of a built JIG.
 *
 * Events: `toggle-reshuffle`, `edit-bank`, `open-activity`, `change-look`, `done`.
 */
@customElement("ai-review-settings")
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
                .wrap {
                    max-width: 960px;
                    margin: 0 auto;
                    display: grid;
                    gap: 18px;
                }
                .top {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 16px;
                }
                .pill.red {
                    background-color: var(--ai-red);
                    border-color: var(--ai-red);
                    color: #fff;
                    padding: 10px 24px;
                    font-size: 15px;
                }
                .kicker {
                    font-size: 12px;
                    font-weight: 700;
                    letter-spacing: 1px;
                    color: #fff;
                    opacity: 0.85;
                }
                h1 {
                    margin: 0;
                    font-size: 26px;
                    color: #fff;
                }
                .card {
                    background-color: #fff;
                    border-radius: 20px;
                    box-shadow: 0 6px 24px rgba(25, 33, 80, 0.15);
                    padding: 8px 24px;
                }
                .row {
                    display: grid;
                    grid-template-columns: 1fr auto;
                    gap: 16px;
                    align-items: center;
                    padding: 16px 0;
                    border-bottom: 1px solid #eef2f8;
                }
                .row:last-child {
                    border-bottom: none;
                }
                .title {
                    font-weight: 700;
                    font-size: 15px;
                }
                .desc {
                    font-size: 13px;
                    color: #6b7590;
                    margin-top: 2px;
                }
                button {
                    font-family: inherit;
                    cursor: pointer;
                }
                .pill {
                    border-radius: 999px;
                    padding: 8px 16px;
                    font-size: 13px;
                    font-weight: 600;
                    border: 1px solid var(--ai-border-2);
                    background-color: #fff;
                    color: var(--ai-chip-text);
                }
                .pill.navy {
                    background-color: var(--ai-navy);
                    border-color: var(--ai-navy);
                    color: #fff;
                }
                .switch {
                    width: 48px;
                    height: 28px;
                    border-radius: 14px;
                    border: none;
                    background-color: #cfd6e4;
                    position: relative;
                }
                .switch::after {
                    content: "";
                    position: absolute;
                    top: 3px;
                    left: 3px;
                    width: 22px;
                    height: 22px;
                    border-radius: 11px;
                    background-color: #fff;
                    transition: left 0.15s;
                }
                .switch.on {
                    background-color: var(--ai-green);
                }
                .switch.on::after {
                    left: 23px;
                }
                .on-text {
                    color: var(--ai-green);
                    font-weight: 700;
                    font-size: 14px;
                }
                .look {
                    display: grid;
                    grid-template-columns: 160px 1fr auto;
                    gap: 16px;
                    align-items: center;
                    padding: 16px 0;
                }
                .look img {
                    width: 160px;
                    aspect-ratio: 16 / 9;
                    object-fit: cover;
                    border-radius: 10px;
                }
                .plays {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 16px;
                    padding: 12px 0 16px;
                }
                .play h3 {
                    margin: 0 0 8px;
                    font-size: 12px;
                    letter-spacing: 1px;
                    color: #6b7590;
                }
                .activity {
                    display: flex;
                    gap: 6px;
                    align-items: center;
                    margin-bottom: 6px;
                    font-size: 13px;
                }
                .activity .name {
                    width: 120px;
                    flex: none;
                }
                .q {
                    font-size: 11px;
                    font-weight: 700;
                    border-radius: 6px;
                    padding: 2px 6px;
                    background-color: var(--ai-fill);
                    color: var(--ai-chip-text);
                }
                .q.hl {
                    background-color: var(--ai-yellow);
                    color: var(--ai-navy);
                }
                .more {
                    font-size: 11px;
                    color: #8a93ad;
                }
            `,
        ];
    }

    @property({ type: Number }) count: number = 0;
    @property({ type: Number }) activities: number = 0;
    @property({ type: Boolean }) reshuffle: boolean = true;
    @property({ type: String }) perPlaySummary: string = "";
    @property({ type: String }) themeId: string = "";
    @property({ type: String }) themeLabel: string = "";
    @property({ type: String }) topic: string = "";
    @property({ type: Boolean }) aiPicked: boolean = true;
    /** Two plays, each a list of activities with their dealt question numbers */
    @property({ type: Array }) plays: Array<Array<ExampleActivity>> = [];
    @property({ type: Number }) highlight: number = 7;

    private fire(name: string) {
        this.dispatchEvent(new CustomEvent(name));
    }

    private renderPlay(play: Array<ExampleActivity>, n: number) {
        return html`<div class="play">
            <h3>PLAY ${n}</h3>
            ${play.map((a) => {
                const shown = a.questions.slice(0, 3);
                const hasHl = a.questions.includes(this.highlight);
                const chips = hasHl && !shown.includes(this.highlight) ? [...shown.slice(0, 2), this.highlight] : shown;
                const more = a.questions.length - chips.length;
                return html`<div class="activity">
                    <span class="name">${a.label}</span>
                    ${chips.map((q) => html`<span class="q ${q === this.highlight ? "hl" : ""}">Q${q}</span>`)}
                    ${more > 0 ? html`<span class="more">+${more}</span>` : nothing}
                    ${a.questions.length === 0 ? html`<span class="more">skipped this play</span>` : nothing}
                </div>`;
            })}
        </div>`;
    }

    render() {
        return html`
            <div class="wrap">
                <div class="top">
                    <div>
                        <div class="kicker">JIG BUILT · ${this.count} QUESTIONS · ${this.activities} ACTIVITIES</div>
                        <h1>Assess &amp; Review settings</h1>
                    </div>
                    <button class="pill red" title="Open the side panel" @click=${() => this.fire("done")}>Done</button>
                </div>
                <div class="card">
                    <div class="row">
                        <div>
                            <div class="title">Reshuffle every play</div>
                            <div class="desc">Each question moves to a different activity each time a student plays</div>
                        </div>
                        <button class="switch ${this.reshuffle ? "on" : ""}" role="switch"
                            aria-checked=${this.reshuffle ? "true" : "false"}
                            @click=${() => this.fire("toggle-reshuffle")}></button>
                    </div>
                    <div class="row">
                        <div>
                            <div class="title">Question bank · ${this.count} questions</div>
                            <div class="desc">Kept on the JIG. Questions are edited here only, not inside an activity</div>
                        </div>
                        <button class="pill" @click=${() => this.fire("edit-bank")}>Edit bank</button>
                    </div>
                    <div class="row">
                        <div>
                            <div class="title">Questions per activity</div>
                            <div class="desc">Change it in each activity's Settings step</div>
                        </div>
                        <button class="pill" @click=${() => this.fire("open-activity")}>${this.perPlaySummary} · open an activity</button>
                    </div>
                    <div class="row">
                        <div>
                            <div class="title">Scores</div>
                            <div class="desc">Saved to Jigzi tracking, per student and per question, like any JIG</div>
                        </div>
                        <span class="on-text">✓ On</span>
                    </div>
                </div>
                <div class="card">
                    <div class="look">
                        ${this.themeId
                            ? html`<img src=${mediaUi(`theme/${this.themeId}/bg.jpg`)} alt="" />`
                            : html`<span></span>`}
                        <div>
                            <div class="title">Look: ${this.themeLabel}</div>
                            <div class="desc">
                                ${this.aiPicked ? "Jigzi theme picked by AI for " : "Jigzi theme for "}<span dir="auto">${this.topic}</span>
                                · used by all ${this.activities} activities
                            </div>
                        </div>
                        <button class="pill navy" @click=${() => this.fire("change-look")}>Change look</button>
                    </div>
                </div>
                ${this.plays.length
                    ? html`<div class="card">
                          <div class="row" style="border-bottom:none;padding-bottom:0">
                              <div class="title">Example: where questions land in two plays (Q${this.highlight} highlighted)</div>
                          </div>
                          <div class="plays">${this.plays.map((p, i) => this.renderPlay(p, i + 1))}</div>
                      </div>`
                    : nothing}
            </div>
        `;
    }
}
