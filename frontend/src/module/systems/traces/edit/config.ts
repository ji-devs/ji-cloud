// Limits of the trace editor (components/src/traces/edit/config.rs). Consumers: edit/draw/actions.ts.

/** The smallest drawing that is kept, as a fraction of the stage. */
export const MIN_HEIGHT_THRESHOLD = 0.02;
export const MIN_WIDTH_THRESHOLD = 0.02;
/** How far a drawing must reach from a straight line, in design px. */
export const MIN_THICKNESS = 10;
