// The home bundle's pages by URL: the home page and its search, the help center, the prices and the plans
// (frontend/apps/crates/entry/home/src/{lib,router}.rs).
//
// Consumers: entries/home. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { HomeRoute } from "../../contract/index";
import { unwrapSome } from "../../lib/crash";
import { init } from "../../lib/init";
import { emitted, routedMemo } from "../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../ui/overlay-container/overlay-container";
import { PageHeader } from "../../ui/page-header/page-header";
import { PageNotFound } from "../../ui/page-message/page-message";
import { HelpCenter } from "./help-center";
import { Home } from "./home/home";
import { Plan } from "./plan";
import { Pricing } from "./pricing/pricing";

export function HomeRouter(): JSX.Element {
  const url = routerUrlSignal();
  // Boxed: every URL change mounts a new page, also Back to the address of a search or a tab.
  const page = routedMemo<{ readonly route: HomeRoute } | undefined>(() => {
    const route = routeFromUrl(url());
    return typeof route === "object" && "Home" in route ? { route: route.Home } : undefined;
  });
  return (
    <main style={{ display: "grid" }}>
      <Show when={emitted(page)} keyed fallback={<NoPage />}>
        {({ route }) => <HomePage route={route} />}
      </Show>
      <OverlayContainer />
    </main>
  );
}

function NoPage(): JSX.Element {
  return (
    <>
      <PageHeader />
      <PageNotFound />
    </>
  );
}

function HomePage(props: { route: HomeRoute }): JSX.Element {
  const { route } = props;
  if (route === "Home") return <Home />;
  if (route === "Help") return <HelpCenter />;
  if ("Search" in route) return <Home search={route.Search} />;
  if ("Pricing" in route) return <Pricing route={route.Pricing} />;
  return <Plan plan={route.Plan} />;
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startHome(): Promise<void> {
  loadFontAwesome();
  await init();
  render(
    () => (
      <CrashBoundary>
        <HomeRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
