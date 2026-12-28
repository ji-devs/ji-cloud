// dir="auto" for user content: the only per-text direction handling.
//
// Owns: the attribute value every element showing or editing user-written text carries, so the browser picks the
// direction from the first strong character (Hebrew right to left, English left to right, each paragraph on its own).
// This covers two of the three RTL meanings: rich text (each paragraph carries dir="auto"; the stored WysiwygValue
// has no direction key, contract/wire/wysiwyg.ts) and user-content fields. The third, the JIG player direction
// setting, is lib/direction.ts.
// The sites, all of them (frontend/elements/src and frontend/apps/crates, grep for dir="auto" / "dir", "auto"):
//   rich text: core/wysiwyg/wysiwyg-output-renderer.ts:110 (each <p>), core/wysiwyg/slate-wysiwyg-react/Element.ts:8;
//   elements: module/_groups/cards/play/card/text.ts:37, module/_common/edit/widgets/lists/single/
//   single-list-input.ts:71, lists/dual/dual-list-input.ts:67, core/inputs/primitives/textarea-content.ts:176,
//   module/find-answer/question-banner.ts:32, core/overlays/tooltip/info.ts:283 (body section),
//   entry/home/home/search-results/search-result.ts:399,408, entry/asset/play/playlist/playlist-main.ts:166,180,
//   playlist-item.ts:130,137,163, entry/asset/play/jig/sidebar/jig-info.ts:255;
//   Rust (attr or prop): entry/asset/edit/src/edit/course/unit_editor/dom.rs:131,149,
//   edit/publish/pre_publish/dom/mod.rs:215,244, entry/module/tapping-board/edit/src/base/sidebar/step_3/dom.rs:118,
//   entry/module/find-answer/edit/src/base/sidebar/step_3/dom.rs:882, components/src/instructions/editor/dom.rs:63,
//   entry/admin/src/schools/table/dom.rs:171,182, entry/community/src/member_details/dom.rs:260,
//   community/src/circle_list/create_circle/dom.rs:26,40, community/src/circle_details/dom.rs:197,208,
//   community/src/circle_details/edit_name/dom.rs:42, community/src/circle_details/edit_about/dom.rs:41.
// Each port puts DIR_AUTO on the same element; it adds it nowhere else (no other element of the Rust or Lit UI sets dir).
// Consumers: the ports of those elements. Cases: the Hebrew/RTL views of their pages and modules.

/** The value of the `dir` attribute on user content. */
export const DIR_AUTO = "auto";
