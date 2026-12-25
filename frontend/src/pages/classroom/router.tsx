// The classroom bundle's pages by URL, between the page's header and footer
// (frontend/apps/crates/entry/classroom/src/{lib,dom}.rs).
//
// Consumers: entries/classroom. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ClassroomRoute } from "../../contract/index";
import { unwrapSome } from "../../lib/crash";
import { init } from "../../lib/init";
import { emitted, routedMemo } from "../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../ui/overlay-container/overlay-container";
import { PageFooter } from "../../ui/page-footer/page-footer";
import { PageHeader } from "../../ui/page-header/page-header";
import { Codes } from "./codes";
import { KidZones } from "./kidzones/kidzones";
import type { KidZonesPage } from "./kidzones/state";
import styles from "./router.module.css";

interface ClassroomPage {
  readonly route: ClassroomRoute;
}

function pageOf(route: ClassroomRoute): JSX.Element {
  if (typeof route === "object" && "Codes" in route) return <Codes route={route.Codes} />;
  let page: KidZonesPage = "Home";
  if (route === "Classes") page = "List";
  else if (typeof route === "object") page = { classId: route.Class };
  return <KidZones page={page} />;
}

export function ClassroomRouter(): JSX.Element {
  const url = routerUrlSignal();
  // Boxed: every URL change mounts a new page.
  // Legacy behavior: a URL under /classroom that is no route, also /classroom/ with a slash at the end, leaves the page empty between the header and the footer
  // (frontend/apps/crates/entry/classroom/src/dom.rs:37-47, PB-Q-classroom-03).
  // Legacy behavior: a malformed JIG id or code in the URL is a crash (utils/src/routes.rs:493-503, PB-Q-classroom-01,
  // PB-Q-classroom-02).
  const page = routedMemo<ClassroomPage | undefined>(() => {
    const route = routeFromUrl(url());
    if (typeof route !== "object" || !("Classroom" in route)) return undefined;
    return { route: route.Classroom };
  });
  return (
    <div>
      <main class={styles["main"]}>
        <PageHeader />
        <Show when={emitted(page)} keyed>
          {(shown) => pageOf(shown.route)}
        </Show>
        <PageFooter />
        <OverlayContainer />
      </main>
    </div>
  );
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startClassroom(): Promise<void> {
  loadFontAwesome();
  await init();
  render(
    () => (
      <CrashBoundary>
        <ClassroomRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
