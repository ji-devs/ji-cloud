// The title bar and the page of one student-code route (frontend/apps/crates/entry/classroom/src/codes/dom.rs).
//
// Consumers: pages/classroom/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ClassroomCodesRoute } from "../../contract/index";
import { onCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { linkProps } from "../../lib/routes";
import { CodeSessions } from "./code-sessions/code-sessions";
import styles from "./codes.module.css";
import { JigCodes } from "./jig-codes/jig-codes";
import { Jigs } from "./jigs/jigs";

const STR_TITLE = "My classes";

export interface CodesProps {
  /** Read once: the router makes a new page for another URL. */
  route: ClassroomCodesRoute;
}

function pageOf(route: ClassroomCodesRoute): JSX.Element {
  if (route === "Jigs") return <Jigs />;
  if ("JigCodes" in route) return <JigCodes jigId={route.JigCodes} />;
  const [jigId, code] = route.JigCodeSession;
  return <CodeSessions jigId={jigId} code={code} />;
}

export function Codes(props: CodesProps): JSX.Element {
  const list = createMutable({});
  // The title on the list itself loads the list again: its own link would only add the same address to the history.
  const reload = onCapture(
    "click",
    (event) => {
      if (props.route !== "Jigs" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      list.set({});
    },
    { passive: false },
  );
  const link = linkProps({ Classroom: { Codes: "Jigs" } });
  return (
    <div data-component="Codes">
      <h1 class={styles["title"]}>
        <a class={styles["titleLink"]} {...link} ref={[reload, link.ref]}>
          {STR_TITLE}
        </a>
      </h1>
      <div class={styles["widthHolder"]}>
        <Show when={list.signal()} keyed>
          {(_visit) => pageOf(props.route)}
        </Show>
      </div>
    </div>
  );
}
