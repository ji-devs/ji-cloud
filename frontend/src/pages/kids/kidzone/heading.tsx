// A heading that takes focus when its screen appears, so screen readers say where they are and the keyboard starts from
// the top (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:76-88).
// Consumers: pages/kids. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../../lib/routed";

export function Heading(props: { readonly children: JSX.Element }): JSX.Element {
  let heading: HTMLHeadingElement | undefined;
  routedOnSettled(() => heading?.focus());
  return (
    <h1
      tabindex="-1"
      ref={(element) => {
        heading = element;
      }}
    >
      {props.children}
    </h1>
  );
}
