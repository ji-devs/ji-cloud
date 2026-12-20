/** Every editor control reports through one event, `tracing-action`, read by the Rust state. */
export interface TracingAction {
    kind: string;
    value?: string;
    index?: number;
    to?: number;
    number?: number;
    flag?: boolean;
}

export function emitAction(el: HTMLElement, action: TracingAction) {
    el.dispatchEvent(new CustomEvent("tracing-action", { detail: action, bubbles: true, composed: true }));
}
