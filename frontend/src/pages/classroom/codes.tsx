// The title bar and the page of one student-code route (frontend/apps/crates/entry/classroom/src/codes/dom.rs).
//
// Consumers: pages/classroom/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ClassroomCodesRoute } from "../../contract/index";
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
  return (
    <div data-component="Codes">
      <h1 class={styles["title"]}>
        <a class={styles["titleLink"]} {...linkProps({ Classroom: { Codes: "Jigs" } })}>
          {STR_TITLE}
        </a>
      </h1>
      <div class={styles["widthHolder"]}>{pageOf(props.route)}</div>
    </div>
  );
}
