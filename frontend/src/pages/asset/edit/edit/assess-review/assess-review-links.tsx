// "Question bank" and "Assess & Review settings" in the sidebar of an Assess & Review JIG
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/dom.rs:205-254 and
// elements/src/entry/asset/edit/assess-review/sidebar-links.ts). Consumer: ../sidebar/sidebar.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../../../../lib/routed";
import { goToRouteJig } from "../actions";
import { jigEditRoute, type AssetEditState } from "../state";
import styles from "./assess-review-links.module.css";
import { fetchBank } from "./requests";

const STR_BANK = "Question bank";
const STR_BANK_ICON = "❓ ";
const STR_SETTINGS = "Assess & Review settings";
const STR_SETTINGS_ICON = "⚙ ";

export interface AssessReviewLinksProps {
  /** Read once. */
  readonly editor: AssetEditState;
  readonly collapsed: boolean;
}

export function AssessReviewLinks(props: AssessReviewLinksProps): JSX.Element {
  const { editor } = props;
  // check_unfinished: a build that never finished opens its panel. The request goes out after the save of the publish
  // form, which the same draft starts (utils/src/editable_asset/editable_jig.rs:136-172). The links settle before the
  // form's effects run, so it steps back twice: behind those effects, and behind the save that they queue.
  // The two pages of the links read the bank themselves, and find the same.
  const opening = jigEditRoute(editor.route.get());
  const isRead = opening === "QuestionBank" || opening === "AssessReview";
  if (!isRead) routedOnSettled(() => queueMicrotask(() => queueMicrotask(() => void fetchBank(editor))));
  const page = () => jigEditRoute(editor.route.signal());
  return (
    <span
      class={styles["host"]}
      // Nothing to open until the build is done. visible_signal (dominator): inline and important.
      style={editor.aiUnfinished.signal() ? "display: none !important" : undefined}
      data-component="AssessReviewLinks"
      data-slot="publish"
      data-collapsed={props.collapsed ? "" : undefined}
    >
      <button
        form=""
        class={page() === "QuestionBank" ? styles["on"] : undefined}
        title={STR_BANK}
        onClick={() => goToRouteJig(editor, "QuestionBank")}
      >
        {STR_BANK_ICON}
        <span class={styles["text"]}>{STR_BANK}</span>
      </button>
      <button
        form=""
        class={page() === "AssessReview" ? styles["on"] : undefined}
        title={STR_SETTINGS}
        onClick={() => goToRouteJig(editor, "AssessReview")}
      >
        {STR_SETTINGS_ICON}
        <span class={styles["text"]}>{STR_SETTINGS}</span>
      </button>
    </span>
  );
}
