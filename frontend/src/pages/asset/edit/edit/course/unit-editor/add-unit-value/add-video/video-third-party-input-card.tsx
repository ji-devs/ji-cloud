// What stands around the field of a video link. Consumer: add-video.tsx.
//
// Legacy behavior: the element was not in this page's bundle, so there is no card, no YouTube logo and no spacing: only an
// inline element around the field (elements/src/_bundles/asset/edit/imports.ts,
// frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_video/dom.rs:26, PB-AUD-005).
import type { JSX } from "@solidjs/web";

export function VideoThirdPartyInputCard(props: { children: JSX.Element }): JSX.Element {
  return <span>{props.children}</span>;
}
