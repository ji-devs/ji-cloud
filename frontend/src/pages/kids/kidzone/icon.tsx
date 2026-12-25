// An icon beside a text, hidden from screen readers (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:62-67).
// Consumers: pages/kids. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";

export function Icon(props: { readonly name: string }): JSX.Element {
  return <FaIcon icon={props.name} host={{ "aria-hidden": "true" }} />;
}
