// Test support of the students' JIGs: the browser's IntersectionObserver, which jsdom has not.
// Consumers: the tests of ui/kidzone, pages/kids and pages/classroom/kidzones.
import { flush } from "solid-js";
import { vi } from "vitest";

export interface Watched {
  readonly element: Element;
  readonly options: IntersectionObserverInit | undefined;
  isStopped: boolean;
  /** The card comes near the screen, or leaves it. */
  move(isNear: boolean): void;
}

/** Until the test ends (unstubGlobals). Nothing is near before `move` says so. */
export function stubNearness(): Watched[] {
  const all: Watched[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      readonly own: Watched[] = [];
      constructor(
        readonly callback: (entries: readonly Pick<IntersectionObserverEntry, "isIntersecting">[]) => void,
        readonly options?: IntersectionObserverInit,
      ) {}
      observe(element: Element): void {
        const move = (isNear: boolean): void => {
          this.callback([{ isIntersecting: isNear }]);
          flush();
        };
        const watched = { element, options: this.options, isStopped: false, move };
        this.own.push(watched);
        all.push(watched);
      }
      disconnect(): void {
        for (const watched of this.own) watched.isStopped = true;
      }
    },
  );
  return all;
}
