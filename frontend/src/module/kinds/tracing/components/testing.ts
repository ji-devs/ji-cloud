// What jsdom lacks for the tracing board, and a pointer that draws on it.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/tracing. Cases: none of its own.
import { flush } from "solid-js";
import { vi } from "vitest";

/** Page positions are glyph units. Returns what the media query for less motion reports. */
export function stubBoard(reducedMotion = false): { setReducedMotion: (matches: boolean) => void } {
  const listeners = new Set<(event: { readonly matches: boolean }) => void>();
  vi.stubGlobal("matchMedia", () => ({
    matches: reducedMotion,
    addEventListener: (_: string, listener: (event: { readonly matches: boolean }) => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: (event: { readonly matches: boolean }) => void) => listeners.delete(listener),
  }));
  const at = { x: 0, y: 0, matrixTransform: () => ({ x: at.x, y: at.y }) };
  Object.assign(SVGSVGElement.prototype, { getScreenCTM: () => ({ inverse: () => undefined }), createSVGPoint: () => at, setPointerCapture: vi.fn() });
  return {
    setReducedMotion: (matches) => {
      listeners.forEach((listener) => listener({ matches }));
      flush();
    },
  };
}

export function boardSvg(index = 0): SVGSVGElement {
  const svg = document.querySelectorAll<SVGSVGElement>('[data-component="TracingBoard"] > svg')[index];
  if (svg === undefined) throw new Error(`no board ${index}`);
  return svg;
}

/** The text nodes of an element, without the empty ones that mark a place. */
export function texts(element: Element | null | undefined): string[] {
  return [...(element?.childNodes ?? [])].map((node) => node.textContent ?? "").filter((text) => text !== "");
}

export function pointerEvent(type: string, [x, y]: readonly [number, number], options: { target?: Element; pointerId?: number; button?: number } = {}): void {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: options.button ?? 0 });
  Object.defineProperty(event, "pointerId", { value: options.pointerId ?? 1 });
  (options.target ?? boardSvg()).dispatchEvent(event);
  flush();
}

/** Presses at the first position, moves over the others in steps of `step` units, and lets go. */
export function drawLine(positions: readonly (readonly [number, number])[], step = 20): void {
  const [first, ...others] = positions;
  if (first === undefined) return;
  pointerEvent("pointerdown", first);
  let from = first;
  for (const to of others) {
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
    for (let i = 1; i <= steps; i++) pointerEvent("pointermove", [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    from = to;
  }
  pointerEvent("pointerup", from);
}
