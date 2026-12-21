import {
    LitElement,
    html,
    css,
    customElement,
    property,
    query,
    PropertyValues,
} from "lit-element";
import { nothing } from "lit-html";

/**
 * A variation's image on a checkerboard (so transparency shows), with an optional overlay to
 * paint the area to change.
 *
 * - The image is a plain <img>. It is never drawn into the canvas, so a cross-origin image can't
 *   taint it and export always works.
 * - The canvas has the image's natural size (`width` x `height`, from the API) and is stretched
 *   over the image with CSS.
 * - After each stroke the element dispatches `custom-change` with `value`: the mask as a
 *   hard-edged black-and-white PNG (white = the painted area to change), base64 without a data
 *   URL prefix, or "" when nothing is painted.
 * - Changing `resetKey` clears the paint.
 */
@customElement("image-ai-edit-canvas")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                }
                .frame {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    border-radius: 10px;
                    background-color: #fff;
                    background-image: linear-gradient(45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(-45deg, #e5e7ef 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #e5e7ef 75%),
                        linear-gradient(-45deg, transparent 75%, #e5e7ef 75%);
                    background-size: 20px 20px;
                    background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
                    min-height: 200px;
                    padding: 8px;
                }
                .stack {
                    position: relative;
                    display: inline-block;
                    line-height: 0;
                }
                img {
                    max-width: 100%;
                    max-height: var(--ai-edit-max-height, 460px);
                    display: block;
                    user-select: none;
                    -webkit-user-drag: none;
                }
                canvas {
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    opacity: 0.55;
                    touch-action: none;
                }
                canvas.painting {
                    cursor: crosshair;
                }
                canvas.idle {
                    pointer-events: none;
                }
                .label {
                    text-align: center;
                    margin-top: 4px;
                    font-size: 13px;
                    color: var(--dark-gray-5, #555);
                }
            `,
        ];
    }

    @property()
    src: string = "";

    @property()
    label: string = "";

    @property({ type: Number })
    width: number = 0;

    @property({ type: Number })
    height: number = 0;

    /** Whether painting is on (and the overlay shown) */
    @property({ type: Boolean })
    paintable: boolean = false;

    /** Whether to show the paint at all */
    @property({ type: Boolean })
    showMask: boolean = false;

    /** Brush diameter, in on-screen pixels */
    @property({ type: Number })
    brushSize: number = 30;

    /** Change it to clear the paint */
    @property({ type: Number })
    resetKey: number = 0;

    @query("canvas")
    canvas?: HTMLCanvasElement;

    private drawing = false;
    private last: { x: number; y: number } | null = null;
    private painted = false;

    updated(changed: PropertyValues) {
        if (
            (changed.has("resetKey") && changed.get("resetKey") !== undefined) ||
            changed.has("width") ||
            changed.has("height")
        ) {
            // the paint belongs to one picture: a new size, or a reset, drops it
            this.clear(true);
        }
    }

    private clear(announce: boolean) {
        const canvas = this.canvas;
        if (canvas) {
            const ctx = canvas.getContext("2d");
            ctx?.clearRect(0, 0, canvas.width, canvas.height);
        }
        const wasPainted = this.painted;
        this.painted = false;
        if (announce && wasPainted) {
            this.emit("");
        }
    }

    private point(evt: PointerEvent) {
        const canvas = this.canvas!;
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((evt.clientX - rect.left) / rect.width) * canvas.width,
            y: ((evt.clientY - rect.top) / rect.height) * canvas.height,
            scale: canvas.width / Math.max(rect.width, 1),
        };
    }

    private stroke(to: { x: number; y: number; scale: number }) {
        const ctx = this.canvas?.getContext("2d");
        if (!ctx) return;
        ctx.strokeStyle = "rgb(255, 60, 60)";
        ctx.fillStyle = "rgb(255, 60, 60)";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = this.brushSize * to.scale;
        const from = this.last ?? to;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(to.x, to.y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        this.last = to;
        this.painted = true;
    }

    private onDown(evt: PointerEvent) {
        if (!this.paintable) return;
        evt.preventDefault();
        this.canvas?.setPointerCapture(evt.pointerId);
        this.drawing = true;
        this.last = null;
        this.stroke(this.point(evt));
    }

    private onMove(evt: PointerEvent) {
        if (!this.drawing) return;
        this.stroke(this.point(evt));
    }

    private onUp() {
        if (!this.drawing) return;
        this.drawing = false;
        this.last = null;
        this.emit(this.exportMask());
    }

    /** The paint as a hard-edged black-and-white PNG (white = painted), base64; "" if none. */
    exportMask(): string {
        const canvas = this.canvas;
        if (!canvas || !this.painted) return "";
        const out = document.createElement("canvas");
        out.width = canvas.width;
        out.height = canvas.height;
        const ctx = out.getContext("2d");
        const source = canvas.getContext("2d");
        if (!ctx || !source) return "";
        const data = source.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = data.data;
        let any = false;
        for (let i = 0; i < pixels.length; i += 4) {
            const on = pixels[i + 3] >= 128;
            any = any || on;
            const value = on ? 255 : 0;
            pixels[i] = value;
            pixels[i + 1] = value;
            pixels[i + 2] = value;
            pixels[i + 3] = 255;
        }
        if (!any) return "";
        ctx.putImageData(data, 0, 0);
        return out.toDataURL("image/png").replace(/^data:image\/png;base64,/, "");
    }

    private emit(value: string) {
        this.dispatchEvent(
            new CustomEvent("custom-change", { detail: { value } })
        );
    }

    private onImageError() {
        this.dispatchEvent(new CustomEvent("image-error", {}));
    }

    render() {
        const canvasClass = this.paintable ? "painting" : "idle";
        return html`
            <div class="frame">
                <div class="stack">
                    <img
                        src=${this.src}
                        draggable="false"
                        @error=${() => this.onImageError()}
                    />
                    ${this.width > 0 && this.height > 0
                        ? html`<canvas
                              class=${canvasClass}
                              style=${this.showMask || this.paintable
                                  ? ""
                                  : "visibility: hidden"}
                              width=${this.width}
                              height=${this.height}
                              @pointerdown=${(e: PointerEvent) => this.onDown(e)}
                              @pointermove=${(e: PointerEvent) => this.onMove(e)}
                              @pointerup=${() => this.onUp()}
                              @pointercancel=${() => this.onUp()}
                          ></canvas>`
                        : nothing}
                </div>
            </div>
            ${this.label
                ? html`<div class="label">${this.label}</div>`
                : nothing}
        `;
    }
}
