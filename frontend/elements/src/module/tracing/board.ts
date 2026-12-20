import { LitElement, html, svg, css, customElement, property, internalProperty, PropertyValues } from "lit-element";
import { unsafeSVG } from "lit-html/directives/unsafe-svg";
import { nothing, SVGTemplateResult } from "lit-html";
import { CursorKind, CURSORS, CURSOR_SIZE, cursorInner } from "./cursors";
import {
    InkSegment,
    Point,
    colorHex,
    GLITTER_GOLD,
    GOLD_STOPS,
    LANE_FILL,
    LANE_BORDER,
    CENTERLINE,
    BADGE,
    START_RING,
    TOLERANCE_BAND,
    OFF_TRACK,
} from "./types";

// Same values as frontend/apps/crates/entry/module/tracing/_common/src/config.rs
// (LINE_WIDTH_RATIO, LANE_BORDER_EXTRA, SPARKLE_MS): change both together.
const LINE_WIDTH_RATIO = 0.14;
const LANE_BORDER_EXTRA = 12;
const SPARKLE_MS = 400;
/** A point-handle press becomes a drag after this much travel (glyph units). */
const DRAG_THRESHOLD = 8;

const STR_OOPS = "Oops, back inside the lines!";
const STR_BOARD_LABEL = "Tracing board";

interface Sparkle {
    id: number;
    x: number;
    y: number;
}

/**
 * The tracing board: an SVG in the 1000 × 1000 glyph box that draws lanes, centerlines,
 * start badges, the student's ink and the cursor. It holds no tracing logic: pointer events
 * are converted to glyph units and sent out as `trace-down`, `trace-move` and `trace-up`
 * (detail `{x, y}`), and the Rust state sends back what to draw.
 */
@customElement("tracing-board")
export class TracingBoard extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    position: relative;
                    width: 760rem;
                    height: 760rem;
                    user-select: none;
                    -webkit-user-select: none;
                }
                :host([interactive]) {
                    touch-action: none;
                }
                :host([interactive]) svg {
                    cursor: none;
                }
                :host([system-cursor]) svg {
                    cursor: crosshair;
                }
                svg {
                    width: 100%;
                    height: 100%;
                    display: block;
                    overflow: visible;
                }
                .fading {
                    animation: fade-out 300ms ease-out forwards;
                }
                @keyframes fade-out {
                    to {
                        opacity: 0;
                    }
                }
                .sparkle {
                    animation: sparkle ${SPARKLE_MS}ms ease-out forwards;
                }
                @keyframes sparkle {
                    from {
                        opacity: 1;
                    }
                    to {
                        opacity: 0;
                    }
                }
                .twinkle {
                    animation: twinkle 1.6s linear infinite;
                }
                @keyframes twinkle {
                    to {
                        stroke-dashoffset: -26;
                    }
                }
                .bubble {
                    font-family: Poppins, sans-serif;
                    font-size: 34px;
                    font-weight: 600;
                    color: #192150;
                    background: #fff;
                    border-radius: 24px;
                    padding: 10px 22px;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    white-space: nowrap;
                    display: inline-block;
                }
                .bubble.oops {
                    color: #ffffff;
                    background: #c2410c;
                }
                .point {
                    cursor: grab;
                }
                .badge-text {
                    font-family: Poppins, sans-serif;
                    font-weight: 700;
                    pointer-events: none;
                }
            `,
        ];
    }

    /** Expected strokes: SVG path data in the 1000 box */
    @property({ type: Array })
    strokes: string[] = [];

    @property({ type: Number })
    laneWidth: number = 160;

    /** Glyph outline path (from a font) shown under the lanes */
    @property()
    guideOutline: string = "";

    /** Picture URL shown grey under the lanes */
    @property()
    guideImage: string = "";

    @property({ type: Boolean })
    lanes: boolean = true;

    @property({ type: Boolean })
    centerline: boolean = true;

    /** Numbered start badges */
    @property({ type: Boolean })
    starts: boolean = false;

    /** Direction arrows (gallery, stroke tool) */
    @property({ type: Boolean })
    arrows: boolean = false;

    /** The stroke to start next (yellow ring and parked cursor), or -1 */
    @property({ type: Number })
    activeStroke: number = -1;

    /** Show the yellow ring and park the cursor at the active stroke's start */
    @property({ type: Boolean })
    hint: boolean = false;

    /** A label next to the active start ("Start here", "Start at number 2") */
    @property()
    startLabel: string = "";

    /** Tolerance in glyph units; when > 0 the band (lane + tolerance) is drawn */
    @property({ type: Number })
    tolerance: number = 0;

    /** Highlight one stroke (stroke tool), or -1 */
    @property({ type: Number })
    highlightStroke: number = -1;

    @property({ type: Array })
    ink: InkSegment[] = [];

    /** Removed ink, faded out (or not drawn under reduced motion) */
    @property({ type: Array })
    fading: InkSegment[] = [];

    /** Pointer events go out as trace-* events */
    @property({ type: Boolean, reflect: true })
    interactive: boolean = false;

    /** Keep a crosshair system cursor instead of drawing a cursor (stroke tool) */
    @property({ type: Boolean, reflect: true, attribute: "system-cursor" })
    systemCursor: boolean = false;

    @property()
    cursor: CursorKind = "pencil";

    @property({ type: Number })
    color: number = 0;

    /** Show the "Oops, back inside the lines!" bubble next to the drawing point */
    @property({ type: Boolean })
    oops: boolean = false;

    @property()
    oopsText: string = STR_OOPS;

    /** Accessible name, e.g. "Tracing board, letter A" */
    @property()
    label: string = STR_BOARD_LABEL;

    /** Draggable point handles for every stroke (stroke tool) */
    @property({ type: Boolean })
    editPoints: boolean = false;

    /** The handles: one flat x, y, x, y… list per stroke */
    @property({ type: Array })
    handles: number[][] = [];

    /** Show the cursor parked at the active start even when not interactive (editor canvas) */
    @property({ type: Boolean })
    parked: boolean = false;

    /** Rendered size in rem; cursors are 96rem at the design stage size */
    @property({ type: Number })
    size: number = 760;

    @internalProperty()
    private pointer: Point | null = null;

    @internalProperty()
    private drawing: boolean = false;

    @internalProperty()
    private sparkles: Sparkle[] = [];

    @internalProperty()
    private reducedMotion: boolean = false;

    @internalProperty()
    private badgePositions: Point[] = [];

    private motionQuery: MediaQueryList | null = null;
    private sparkleId = 0;
    private lastSparkle = 0;
    private dragPoint: { stroke: number; index: number; moved: boolean; from: Point } | null = null;
    /** The one pointer being followed; other fingers and a resting palm are ignored */
    private activePointer: number | null = null;

    connectedCallback() {
        super.connectedCallback();
        if (window.matchMedia) {
            this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
            this.reducedMotion = this.motionQuery.matches;
            this.motionQuery.addEventListener("change", this.onMotionChange);
        }
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        if (this.motionQuery) {
            this.motionQuery.removeEventListener("change", this.onMotionChange);
        }
    }

    private onMotionChange = (evt: MediaQueryListEvent) => {
        this.reducedMotion = evt.matches;
    };

    updated(changed: PropertyValues) {
        if (changed.has("strokes") || changed.has("laneWidth")) {
            this.badgePositions = this.computeBadgePositions();
        }
    }

    /** Start points of the strokes, pushed apart along their stroke when they overlap. */
    private computeBadgePositions(): Point[] {
        const positions: Point[] = [];
        const ns = "http://www.w3.org/2000/svg";
        const minGap = Math.max(60, this.laneWidth * 0.5);
        for (const d of this.strokes) {
            let p = startOf(d);
            if (positions.some((q) => dist(p, q) < minGap)) {
                try {
                    const path = document.createElementNS(ns, "path") as SVGPathElement;
                    path.setAttribute("d", d);
                    const length = path.getTotalLength();
                    for (let along = minGap; along < length; along += 10) {
                        const q = path.getPointAtLength(along);
                        if (!positions.some((r) => dist({ x: q.x, y: q.y }, r) < minGap)) {
                            p = { x: q.x, y: q.y };
                            break;
                        }
                    }
                } catch (_) {
                    // keep the start point
                }
            }
            positions.push(p);
        }
        return positions;
    }

    private toGlyph(evt: PointerEvent): Point | null {
        const svgEl = this.shadowRoot?.querySelector("svg") as SVGSVGElement | null;
        if (!svgEl) return null;
        const ctm = svgEl.getScreenCTM();
        if (!ctm) return null;
        const pt = svgEl.createSVGPoint();
        pt.x = evt.clientX;
        pt.y = evt.clientY;
        const p = pt.matrixTransform(ctm.inverse());
        return { x: p.x, y: p.y };
    }

    private emit(name: string, detail: object) {
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }

    private onPointerDown = (evt: PointerEvent) => {
        if (this.activePointer !== null || evt.button !== 0) return;
        const p = this.toGlyph(evt);
        if (!p) return;
        const target = evt.target as Element;
        if (this.editPoints && target && target.hasAttribute("data-point")) {
            const [stroke, index] = (target.getAttribute("data-point") || "0,0").split(",").map(Number);
            this.dragPoint = { stroke, index, moved: false, from: p };
            this.activePointer = evt.pointerId;
            (evt.currentTarget as Element).setPointerCapture(evt.pointerId);
            evt.preventDefault();
            return;
        }
        if (!this.interactive) return;
        this.activePointer = evt.pointerId;
        (evt.currentTarget as Element).setPointerCapture(evt.pointerId);
        evt.preventDefault();
        this.drawing = true;
        this.pointer = p;
        this.emit("trace-down", p);
    };

    private onPointerMove = (evt: PointerEvent) => {
        if (this.activePointer !== null && evt.pointerId !== this.activePointer) return;
        const p = this.toGlyph(evt);
        if (!p) return;
        if (this.dragPoint) {
            if (!this.dragPoint.moved && dist(p, this.dragPoint.from) < DRAG_THRESHOLD) return;
            this.dragPoint.moved = true;
            this.emit("point-move", { stroke: this.dragPoint.stroke, index: this.dragPoint.index, x: p.x, y: p.y });
            return;
        }
        if (!this.interactive) return;
        this.pointer = p;
        if (this.drawing) {
            this.emit("trace-move", p);
            this.maybeSparkle(p);
        }
    };

    private onPointerUp = (evt: PointerEvent) => {
        if (this.activePointer === null || evt.pointerId !== this.activePointer) return;
        this.activePointer = null;
        if (this.dragPoint) {
            const { stroke, index, moved } = this.dragPoint;
            this.dragPoint = null;
            this.emit(moved ? "point-up" : "point-delete", { stroke, index });
            return;
        }
        if (!this.drawing) return;
        this.drawing = false;
        const p = this.toGlyph(evt) || this.pointer;
        this.emit("trace-up", p || { x: 0, y: 0 });
    };

    private onPointerLeave = () => {
        if (!this.drawing) {
            this.pointer = null;
        }
    };

    private maybeSparkle(p: Point) {
        if (this.cursor !== "wand" || this.reducedMotion) return;
        const now = performance.now();
        if (now - this.lastSparkle < 60) return;
        this.lastSparkle = now;
        const id = this.sparkleId++;
        this.sparkles = [...this.sparkles, { id, x: p.x, y: p.y }];
        window.setTimeout(() => {
            this.sparkles = this.sparkles.filter((s) => s.id !== id);
        }, SPARKLE_MS);
    }

    private lineWidth(): number {
        return this.laneWidth * LINE_WIDTH_RATIO;
    }

    private renderLanes() {
        const lane = this.laneWidth;
        return svg`
            ${this.tolerance > 0
                ? this.strokes.map(
                      (d) => svg`<path d=${d} fill="none" stroke=${TOLERANCE_BAND} stroke-width=${this.tolerance * 2} stroke-linecap="round" stroke-linejoin="round" />`,
                  )
                : nothing}
            ${this.lanes
                ? svg`
                ${this.strokes.map(
                    (d) => svg`<path d=${d} fill="none" stroke=${LANE_BORDER} stroke-width=${lane + LANE_BORDER_EXTRA} stroke-linecap="round" stroke-linejoin="round" />`,
                )}
                ${this.strokes.map(
                    (d) => svg`<path d=${d} fill="none" stroke=${LANE_FILL} stroke-width=${lane} stroke-linecap="round" stroke-linejoin="round" />`,
                )}`
                : nothing}
            ${this.highlightStroke >= 0 && this.strokes[this.highlightStroke]
                ? svg`<path d=${this.strokes[this.highlightStroke]} fill="none" stroke="#bfd6ff" stroke-width=${lane} stroke-linecap="round" stroke-linejoin="round" />`
                : nothing}
            ${this.centerline
                ? this.strokes.map(
                      (d) => svg`<path d=${d} fill="none" stroke=${CENTERLINE} stroke-width="6" stroke-dasharray="16 14" stroke-linecap="round" marker-end=${this.arrows ? "url(#arrow)" : ""} />`,
                  )
                : nothing}
        `;
    }

    private renderBadges() {
        if (!this.starts) return nothing;
        const r = Math.max(24, Math.min(40, this.laneWidth * 0.24));
        const positions = this.badgePositions.length === this.strokes.length ? this.badgePositions : this.strokes.map(startOf);
        return positions.map(
            (p, i) => svg`
                <circle cx=${p.x} cy=${p.y} r=${r} fill=${BADGE} stroke="#ffffff" stroke-width="4" />
                <text class="badge-text" x=${p.x} y=${p.y + r * 0.38} font-size=${r * 1.1} fill="#ffffff" text-anchor="middle">${i + 1}</text>
            `,
        );
    }

    private activeStart(): Point | null {
        const d = this.strokes[this.activeStroke];
        return d ? startOf(d) : null;
    }

    private renderStartRing() {
        if (!this.hint) return nothing;
        const p = this.activeStart();
        if (!p) return nothing;
        const r = Math.max(36, this.laneWidth * 0.42);
        return svg`<circle cx=${p.x} cy=${p.y} r=${r} fill="none" stroke=${START_RING} stroke-width="10" />`;
    }

    private renderSegment(seg: InkSegment, cls: string) {
        const pts = seg.points;
        if (pts.length < 3) return nothing;
        const w = this.lineWidth();
        let d = "";
        for (let i = 0; i < pts.length; i += 3) {
            d += `${i === 0 ? "M" : " L"}${pts[i].toFixed(1)} ${pts[i + 1].toFixed(1)}`;
        }
        if (pts.length === 3) {
            // a single point: draw a dot
            d += ` L${(pts[0] + 0.1).toFixed(1)} ${pts[1].toFixed(1)}`;
        }
        const gold = seg.color === GLITTER_GOLD;
        return svg`
            <g class=${cls}>
                <path d=${d} fill="none" stroke=${gold ? "url(#gold)" : colorHex(seg.color)} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" />
                ${gold
                    ? svg`<path class=${this.reducedMotion ? "" : "twinkle"} d=${d} fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="0.1 13" stroke-linecap="round" />`
                    : nothing}
            </g>
        `;
    }

    private renderGlow(seg: InkSegment) {
        const pts = seg.points;
        const runs: string[] = [];
        let current = "";
        for (let i = 0; i < pts.length; i += 3) {
            const off = pts[i + 2] > 0;
            if (off) {
                if (!current) {
                    // start from the previous point so the glow joins the line
                    const j = i >= 3 ? i - 3 : i;
                    current = `M${pts[j].toFixed(1)} ${pts[j + 1].toFixed(1)}`;
                }
                current += ` L${pts[i].toFixed(1)} ${pts[i + 1].toFixed(1)}`;
            } else if (current) {
                current += ` L${pts[i].toFixed(1)} ${pts[i + 1].toFixed(1)}`;
                runs.push(current);
                current = "";
            }
        }
        if (current) runs.push(current);
        const w = this.lineWidth() * 2;
        return runs.map(
            (d) => svg`<path d=${d} fill="none" stroke=${OFF_TRACK} stroke-opacity="0.35" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" />`,
        );
    }

    private renderInk() {
        return svg`
            ${this.ink.map((seg) => this.renderGlow(seg))}
            ${this.ink.map((seg) => this.renderSegment(seg, ""))}
            ${this.reducedMotion ? nothing : this.fading.map((seg) => this.renderSegment(seg, "fading"))}
        `;
    }

    /** Where the cursor is drawn: at the pointer, or parked at the active start. */
    private cursorPoint(): Point | null {
        if (this.parked && !this.interactive) return this.activeStart();
        if (!this.interactive || this.systemCursor) return null;
        if (this.pointer) return this.pointer;
        if (this.hint) return this.activeStart();
        return null;
    }

    private renderCursor(): SVGTemplateResult | typeof nothing {
        const p = this.cursorPoint();
        if (!p) return nothing;
        const art = CURSORS[this.cursor] || CURSORS.pencil;
        const units = (CURSOR_SIZE * 1000) / (this.size || 760);
        const s = units / CURSOR_SIZE;
        const [hx, hy] = art.point;
        const color = this.color === GLITTER_GOLD ? "#e0aa1a" : colorHex(this.color);
        return svg`
            <g transform="translate(${p.x - hx * s} ${p.y - hy * s}) scale(${s})" style="color: ${color}; pointer-events: none">
                ${unsafeSVG(cursorInner(this.cursor))}
            </g>
        `;
    }

    private renderSparkles() {
        if (this.reducedMotion) return nothing;
        const r = 9;
        return this.sparkles.map(
            (s) => svg`
                <g class="sparkle" pointer-events="none">
                    ${[
                        [-22, -14],
                        [18, -20],
                        [4, 22],
                    ].map(([dx, dy]) => svg`<path transform="translate(${s.x + dx} ${s.y + dy})" d="M0 ${-r} L${r * 0.3} ${-r * 0.3} L${r} 0 L${r * 0.3} ${r * 0.3} L0 ${r} L${-r * 0.3} ${r * 0.3} L${-r} 0 L${-r * 0.3} ${-r * 0.3} Z" fill="#f5c518" />`)}
                </g>
            `,
        );
    }

    private renderPointHandles() {
        if (!this.editPoints) return nothing;
        return this.handles.map((flat, strokeIndex) => {
            const out = [];
            for (let i = 0; i + 1 < flat.length; i += 2) {
                out.push(
                    svg`<circle class="point" data-point="${strokeIndex},${i / 2}" cx=${flat[i]} cy=${flat[i + 1]} r="14" fill="#ffffff" stroke=${BADGE} stroke-width="5" />`,
                );
            }
            return out;
        });
    }

    private renderBubble(text: string, at: Point | null, oops: boolean) {
        if (!text || !at) return nothing;
        // rough width of the bubble at 34px Poppins, in glyph units
        const width = Math.min(980, text.length * 20 + 60);
        const fitsRight = at.x + 50 + width <= 1000;
        const x = fitsRight ? at.x + 50 : Math.max(10, at.x - 50 - width);
        const y = Math.min(Math.max(at.y - 120, 0), 900);
        return svg`
            <foreignObject x=${x} y=${y} width=${width} height="100" pointer-events="none">
                <div xmlns="http://www.w3.org/1999/xhtml" class="bubble ${oops ? "oops" : ""}" role="status">${text}</div>
            </foreignObject>
        `;
    }

    render() {
        const oopsAt = this.oops ? this.pointer : null;
        return html`
            <svg
                viewBox="0 0 1000 1000"
                role="img"
                aria-label=${this.label}
                @pointerdown=${this.onPointerDown}
                @pointermove=${this.onPointerMove}
                @pointerup=${this.onPointerUp}
                @pointercancel=${this.onPointerUp}
                @pointerleave=${this.onPointerLeave}
            >
                <defs>
                    <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="1000">
                        ${GOLD_STOPS.map((c, i) => svg`<stop offset=${i / (GOLD_STOPS.length - 1)} stop-color=${c} />`)}
                    </linearGradient>
                    <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                        <path d="M0 0 L10 5 L0 10 z" fill="#e2511c" />
                    </marker>
                </defs>
                ${this.guideImage
                    ? svg`<image href=${this.guideImage} x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid meet" opacity="0.45" style="filter: grayscale(1)" />`
                    : nothing}
                ${this.guideOutline ? svg`<path d=${this.guideOutline} fill="#e4e8f2" fill-rule="nonzero" />` : nothing}
                ${this.renderLanes()} ${this.renderStartRing()} ${this.renderBadges()} ${this.renderInk()}
                ${this.renderPointHandles()} ${this.renderSparkles()} ${this.renderCursor()}
                ${this.renderBubble(this.startLabel, this.activeStart(), false)}
                ${this.renderBubble(this.oops ? this.oopsText : "", oopsAt, true)}
            </svg>
        `;
    }
}

function dist(a: Point, b: Point): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function startOf(d: string): Point {
    const m = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(d || "");
    return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : { x: 0, y: 0 };
}
