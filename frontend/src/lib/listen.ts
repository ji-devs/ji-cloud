// Event listeners with the phase the Rust and Lit code gave them.
//
// Owns: onCapture (the ref helper of every Rust `.event(...)`), onWindowCapture (`.global_event(...)`), onWindow (Lit's
// window and document listeners) and fromShadow. dominator 0.5.31 attaches a plain listener in the capture phase and
// passive (src/dom.rs:493-535, EventOptions::default), so an outer listener runs before an inner one, an inner
// stopPropagation never stops it, and preventDefault does nothing. MouseEnter and MouseLeave are the exception: they bubble by
// default (src/events.rs:281-305) and stay JSX. `bubbles()` listeners and Lit's `@event` listeners are
// JSX on* handlers, which Solid delegates in the bubble phase; every capture listener runs before those.
// Consumers: every component. Rules: documentation/docs/frontend/components.md, "Component rules". Cases: listen.test.ts.
import { routedOnCleanup } from "./routed";

/** Events a shadow root did not let out: dispatched without `composed` (UI Events, HTML). */
const NON_COMPOSED: ReadonlySet<string> = new Set([
  ...["change", "select", "submit", "reset", "invalid", "scroll", "load", "error", "toggle", "close", "cancel"],
  ...["mouseenter", "mouseleave", "pointerenter", "pointerleave"],
  ...["abort", "canplay", "canplaythrough", "durationchange", "emptied", "ended", "loadeddata", "loadedmetadata", "loadstart", "pause", "play"],
  ...["playing", "progress", "ratechange", "seeked", "seeking", "stalled", "suspend", "timeupdate", "volumechange", "waiting"],
]);

/**
 * Whether a non-composed event comes from an element inside a component that had a shadow root (its target carries
 * data-shadow), so that a listener outside the component must not see it.
 */
export function fromShadow(event: Event): boolean {
  const { target, currentTarget } = event;
  return NON_COMPOSED.has(event.type) && target !== currentTarget && target instanceof Element && target.hasAttribute("data-shadow");
}

export interface CaptureOptions {
  /** false is EventOptions::preventable(), and Lit's addEventListener(type, fn, true): preventDefault works. */
  readonly passive?: boolean;
}

/**
 * `.event(...)`: a ref that attaches the listener in the capture phase. It has no removal, because the listener goes with
 * its element. Refs of one element are given as an array in the Rust's order.
 */
export function onCapture<K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options: CaptureOptions = {}): (element: Element) => void {
  const listener = (event: Event): void => {
    if (!fromShadow(event)) handler(event as HTMLElementEventMap[K]);
  };
  return (element) => element.addEventListener(type, listener, { capture: true, passive: options.passive ?? true });
}

/** `.global_event(...)`: call it in a component body. It is live at once and goes with the component. */
export function onWindowCapture<K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void, options: CaptureOptions = {}): void {
  routedOnCleanup(addWindowListener(type, handler, { capture: true, passive: options.passive ?? true }));
}

/** A Lit component's bubbling listener on window or document, for the lifetime of the calling component. */
export function onWindow<K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void): void {
  routedOnCleanup(addWindowListener(type, handler, {}));
}

/** The same outside a component body (handlers, applies): attaches now and returns the removal. */
export function addWindowListener<K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void, options: AddEventListenerOptions): () => void {
  window.addEventListener(type, handler, options);
  return () => window.removeEventListener(type, handler, options);
}
