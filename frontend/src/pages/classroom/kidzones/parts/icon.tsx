// A Font Awesome icon that says nothing to a screen reader (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:63-68).
// Consumers: the views of pages/classroom/kidzones. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";

export interface IconProps {
  name: string;
  class?: string | undefined;
}

export function Icon(props: IconProps): JSX.Element {
  return <FaIcon icon={props.name} host={{ "aria-hidden": "true", class: props.class }} />;
}
