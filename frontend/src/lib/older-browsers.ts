// Stand-ins for functions that Safari has only since version 16 or 17, so that iPads which stay on iOS 15 or 16 can
// use the site. Older ones get the message of backend/pages/templates/spa.html.
//
// Consumer: lib/init, before anything else runs. Cases: older-browsers.test.ts.
import { rethrowIfCrash } from "./crash";

type Shim = (this: never, ...args: never[]) => unknown;

function canParse(url: string | URL, base?: string | URL): boolean {
  try {
    return new URL(url, base).href !== "";
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
}

function any(signals: Iterable<AbortSignal>): AbortSignal {
  const all = [...signals];
  const controller = new AbortController();
  const stop = (event: Event): void => abort(event.currentTarget);
  function abort(signal: EventTarget | null): void {
    for (const one of all) one.removeEventListener("abort", stop);
    controller.abort(signal instanceof AbortSignal ? signal.reason : undefined);
  }
  const aborted = all.find((signal) => signal.aborted);
  if (aborted !== undefined) abort(aborted);
  else for (const signal of all) signal.addEventListener("abort", stop);
  return controller.signal;
}

function toReversed(this: ArrayLike<unknown>): unknown[] {
  return Array.from(this).reverse();
}

function toSorted(this: ArrayLike<unknown>, compare?: (a: unknown, b: unknown) => number): unknown[] {
  return Array.from(this).sort(compare);
}

function toSpliced(this: ArrayLike<unknown>, start: number, count?: number, ...items: unknown[]): unknown[] {
  const copy = Array.from(this);
  copy.splice(start, count ?? (arguments.length > 1 ? 0 : copy.length), ...items);
  return copy;
}

function withItem(this: ArrayLike<unknown>, index: number, value: unknown): unknown[] {
  const copy = Array.from(this);
  copy[index < 0 ? copy.length + index : index] = value;
  return copy;
}

const SHIMS: readonly (readonly [target: object, name: string, shim: Shim])[] = [
  [URL, "canParse", canParse],
  [AbortSignal, "any", any],
  [Array.prototype, "toReversed", toReversed],
  [Array.prototype, "toSorted", toSorted],
  [Array.prototype, "toSpliced", toSpliced],
  [Array.prototype, "with", withItem],
];

/** Adds what the browser doesn't have. */
export function supportOlderBrowsers(): void {
  for (const [target, name, value] of SHIMS) {
    if (!(name in target)) Object.defineProperty(target, name, { value, writable: true, configurable: true });
  }
}
