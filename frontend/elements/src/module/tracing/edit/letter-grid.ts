import { LitElement, html, svg, css, customElement, property } from "lit-element";
import { emitAction } from "./action";

const STR_NOT_READY = "Strokes not drawn yet";

export interface GridGlyph {
    label: string;
    /** "current" (filled blue), "selected" (light blue) or "" */
    state: string;
    disabled: boolean;
    /** stroke paths, drawn as an icon instead of the label (shapes) */
    icon?: string[];
}

/** The 6-column glyph grid. Emits `tracing-action` `{kind: "glyph", value: label}`. */
@customElement("tracing-letter-grid")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                }
                .grid {
                    display: grid;
                    grid-template-columns: repeat(6, minmax(0, 1fr));
                    gap: 8px;
                }
                button {
                    min-width: 0;
                    height: 56px;
                    border-radius: 12px;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    background: #ffffff;
                    font-family: Poppins, sans-serif;
                    font-size: 24px;
                    font-weight: 600;
                    color: var(--dark-blue-8, #192150);
                    cursor: pointer;
                    padding: 4px;
                }
                button.selected {
                    background: #d8e7fe;
                }
                button.current {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                button:disabled {
                    opacity: 0.4;
                    cursor: not-allowed;
                }
                button:focus-visible {
                    outline: 3px solid var(--dark-blue-4, #5662a3);
                    outline-offset: 2px;
                }
                svg {
                    width: 100%;
                    height: 36px;
                }
            `,
        ];
    }

    @property({ type: Array })
    glyphs: GridGlyph[] = [];

    @property({ type: Boolean })
    rtl: boolean = false;

    @property()
    disabledTooltip: string = STR_NOT_READY;

    render() {
        return html`
            <div class="grid" dir=${this.rtl ? "rtl" : "ltr"}>
                ${this.glyphs.map(
                    (g) => html`
                        <button
                            type="button"
                            class=${g.state}
                            ?disabled=${g.disabled}
                            title=${g.disabled ? this.disabledTooltip : g.label}
                            aria-label=${g.label}
                            aria-pressed=${g.state ? "true" : "false"}
                            @click=${() => emitAction(this, { kind: "glyph", value: g.label })}
                        >
                            ${g.icon
                                ? html`<svg viewBox="0 0 1000 1000" aria-hidden="true">
                                      ${g.icon.map(
                                          (d) =>
                                              svg`<path d=${d} fill="none" stroke=${g.state === "current" ? "#ffffff" : "#5662a3"} stroke-width="70" stroke-linecap="round" stroke-linejoin="round" />`,
                                      )}
                                  </svg>`
                                : g.label}
                        </button>
                    `,
                )}
            </div>
        `;
    }
}
