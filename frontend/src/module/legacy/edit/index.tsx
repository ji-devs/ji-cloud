// The page that the JIG editor shows for an activity of an old Ji Tap game, which has no editor.
//
// Consumers: entries/module/legacy/edit. Cases: index.test.ts.
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { unwrapSome } from "../../../lib/crash";
import { init } from "../../../lib/init";
import { applyThemeRootVars } from "../../../ui/styles/theme-vars";
import styles from "./edit.module.css";

const STR_TITLE = "This activity can't be edited";
const STR_TEXT = "It comes from an old Ji Tap game. Your students can still play it, and you can move or delete it in the list on the left.";

function NoEditor(): JSX.Element {
  return (
    <main class={styles["page"]} data-testid="legacy.noEditor">
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <p class={styles["text"]}>{STR_TEXT}</p>
    </main>
  );
}

export async function startLegacyEdit(): Promise<void> {
  applyThemeRootVars();
  await init();
  render(() => <NoEditor />, unwrapSome(document.getElementById("root")));
}
