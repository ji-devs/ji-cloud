// The page of a module editor while its content loads: nothing.
//
// Owns: components/src/module/_common/edit/entry/init/dom.rs. Consumers: entry.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";

export function Init(): JSX.Element {
  return <div data-slot="main" />;
}
