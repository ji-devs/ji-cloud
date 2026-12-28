// Opens the Hebrew keyboard, which types into the box that was used last. Without Sefaria and Dicta, which are other sites
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:27-33).
//
// Consumers: say-step.tsx and the editors with words. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { HebrewButtons } from "../../../ui/hebrew-buttons/hebrew-buttons";
import { typingField } from "./fields";

export function StudioKeys(): JSX.Element {
  return <HebrewButtons kind="keyboard-only" field={typingField} />;
}
