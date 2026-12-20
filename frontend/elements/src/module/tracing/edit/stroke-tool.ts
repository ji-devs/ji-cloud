import { LitElement, html, css, customElement, property, internalProperty } from "lit-element";
import { emitAction } from "./action";

const STR_HEADING = "Draw the strokes in order";
const STR_DRAW = "Draw stroke";
const STR_EDIT = "Edit points";
const STR_CLEAR = "Clear all";
const STR_STROKE = "Stroke";
const STR_DELETE = "Delete";
const STR_LANE = "Lane width";
const STR_EMPTY = "Drag on the canvas to draw the first stroke.";

/**
 * The stroke tool controls: Draw stroke / Edit points / Clear all, the numbered stroke list
 * (drag to reorder, delete each) and the lane width slider. Emits `tracing-action` with kinds
 * `tool` (value draw|edit), `clear`, `stroke` (index), `stroke-delete` (index),
 * `stroke-move` (index, to) and `lane` (number). Extra controls go in the default slot.
 */
@customElement("tracing-stroke-tool")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                    font-family: Poppins, sans-serif;
                    color: var(--dark-blue-8, #192150);
                }
                .title {
                    font-size: 16px;
                    font-weight: 600;
                }
                .tools {
                    display: flex;
                    gap: 8px;
                }
                .tools button,
                .row button {
                    font-family: inherit;
                    font-size: 14px;
                    border-radius: 16px;
                    border: solid 1px var(--light-blue-6, #6ca1fc);
                    background: #ffffff;
                    color: inherit;
                    padding: 6px 14px;
                    cursor: pointer;
                }
                .tools button[aria-pressed="true"] {
                    background: var(--main-blue, #5590fc);
                    border-color: var(--main-blue, #5590fc);
                    color: #ffffff;
                }
                ol {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                .row {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 6px 10px;
                    border-radius: 12px;
                    background: #f3f8fe;
                    cursor: grab;
                }
                .row.selected {
                    background: #d8e7fe;
                }
                .row.drop {
                    outline: 2px dashed var(--dark-blue-4, #5662a3);
                }
                .num {
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    background: #2565d5;
                    color: #ffffff;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: 700;
                    font-size: 14px;
                    flex-shrink: 0;
                }
                .name {
                    flex: 1;
                    background: none;
                    border: none;
                    text-align: start;
                    font: inherit;
                    color: inherit;
                    cursor: pointer;
                }
                .row button.delete {
                    padding: 4px 10px;
                }
                .empty {
                    font-size: 14px;
                    color: var(--dark-gray-5, #6b7280);
                }
                .lane {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    font-size: 14px;
                }
                .lane-row {
                    display: flex;
                    justify-content: space-between;
                }
                input[type="range"] {
                    width: 100%;
                }
            `,
        ];
    }

    @property()
    heading: string = STR_HEADING;

    /** draw | edit */
    @property()
    tool: string = "draw";

    @property({ type: Number })
    count: number = 0;

    @property({ type: Number })
    selected: number = -1;

    @property({ type: Number })
    laneWidth: number = 160;

    @property()
    drawLabel: string = STR_DRAW;

    @property()
    editLabel: string = STR_EDIT;

    @property()
    clearLabel: string = STR_CLEAR;

    @property()
    strokeLabel: string = STR_STROKE;

    @property()
    deleteLabel: string = STR_DELETE;

    @property()
    laneLabel: string = STR_LANE;

    @property()
    emptyLabel: string = STR_EMPTY;

    @internalProperty()
    private dragFrom: number = -1;

    @internalProperty()
    private dropAt: number = -1;

    render() {
        return html`
            <div class="title">${this.heading}</div>
            <div class="tools">
                <button type="button" aria-pressed=${this.tool === "draw" ? "true" : "false"} @click=${() => emitAction(this, { kind: "tool", value: "draw" })}>
                    ${this.drawLabel}
                </button>
                <button type="button" aria-pressed=${this.tool === "edit" ? "true" : "false"} @click=${() => emitAction(this, { kind: "tool", value: "edit" })}>
                    ${this.editLabel}
                </button>
                <button type="button" @click=${() => emitAction(this, { kind: "clear" })}>${this.clearLabel}</button>
            </div>
            ${this.count === 0
                ? html`<div class="empty">${this.emptyLabel}</div>`
                : html`<ol>
                      ${Array.from({ length: this.count }).map(
                          (_, i) => html`<li
                              class="row ${i === this.selected ? "selected" : ""} ${i === this.dropAt ? "drop" : ""}"
                              draggable="true"
                              @dragstart=${() => (this.dragFrom = i)}
                              @dragover=${(e: DragEvent) => {
                                  if (this.dragFrom >= 0) {
                                      e.preventDefault();
                                      this.dropAt = i;
                                  }
                              }}
                              @dragleave=${() => (this.dropAt = -1)}
                              @drop=${(e: DragEvent) => {
                                  e.preventDefault();
                                  if (this.dragFrom >= 0 && this.dragFrom !== i) {
                                      emitAction(this, { kind: "stroke-move", index: this.dragFrom, to: i });
                                  }
                                  this.dragFrom = -1;
                                  this.dropAt = -1;
                              }}
                              @dragend=${() => {
                                  this.dragFrom = -1;
                                  this.dropAt = -1;
                              }}
                          >
                              <span class="num" aria-hidden="true">${i + 1}</span>
                              <button type="button" class="name" @click=${() => emitAction(this, { kind: "stroke", index: i })}>
                                  ${this.strokeLabel} ${i + 1}
                              </button>
                              <button
                                  type="button"
                                  class="delete"
                                  aria-label="${this.deleteLabel} ${this.strokeLabel} ${i + 1}"
                                  @click=${() => emitAction(this, { kind: "stroke-delete", index: i })}
                              >
                                  ✕
                              </button>
                          </li>`,
                      )}
                  </ol>`}
            <label class="lane">
                <span class="lane-row"><span>${this.laneLabel}</span><span>${this.laneWidth}</span></span>
                <input
                    type="range"
                    min="60"
                    max="260"
                    step="10"
                    .value=${`${this.laneWidth}`}
                    @input=${(e: Event) => emitAction(this, { kind: "lane", number: Number((e.target as HTMLInputElement).value) })}
                />
            </label>
            <slot></slot>
        `;
    }
}
