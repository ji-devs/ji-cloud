// What Continue does inside the open step of a design editor: the function the step's sidebar set last.
//
// Owns: the continue_next_fn of the design kinds' bases and its calls in BaseExt::continue_next. The function owns its
// step's state (in Rust an Rc in the closure), so what the state holds ends when another step sets its own function, not
// when the step's sidebar goes: `drop` ends it. A base that is replaced keeps the last one for good.
// Consumers: the bases of the design kinds (for the steps that have a function), their sidebar steps.
// Cases: continue-next.test.ts.

export interface ContinueNext {
  /** continue_next_fn(): whether the step handled the click; false without a function. */
  run(): boolean;
  /** `drop` runs when the next call replaces the function. */
  set(next: (() => boolean) | undefined, drop?: () => void): void;
}

export function createContinueNext(): ContinueNext {
  let current: (() => boolean) | undefined;
  let dropCurrent: (() => void) | undefined;
  return {
    run: () => current?.() ?? false,
    set: (next, drop) => {
      const dropPrevious = dropCurrent;
      current = next;
      dropCurrent = drop;
      dropPrevious?.();
    },
  };
}
