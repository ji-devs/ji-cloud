// The kids bundle's two pages by URL (frontend/apps/crates/entry/kids/src/{lib,router}.rs).
// Consumers: entries/kids. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import type { KidsRoute, Route } from "../../contract/index";
import { unwrapSome } from "../../lib/crash";
import { init } from "../../lib/init";
import { emitted, routedMemo } from "../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { takeCardToken } from "./kidzone/card-token";
import { FamilyPage } from "./kidzone/family-page";
import { KidZonePage } from "./kidzone/kid-zone-page";

/** The kids route of a URL; undefined is an empty page. */
function kidsRouteOf(route: Route): KidsRoute | undefined {
  // Legacy behavior: any other URL, also /kids/<code>/ with a slash at the end, leaves the page empty
  // (frontend/apps/crates/entry/kids/src/router.rs:19-30, PB-Q-kids-16).
  return typeof route === "object" && "Kids" in route ? route.Kids : undefined;
}

export interface KidsRouterProps {
  /** The secret that was in the address of a student's card, or null. Read once. */
  card: string | null;
}

export function KidsRouter(props: KidsRouterProps): JSX.Element {
  const url = routerUrlSignal();
  // Boxed: every URL change mounts a new page, also when the route is the same.
  const page = routedMemo(() => ({ route: kidsRouteOf(routeFromUrl(url())) }));
  // Legacy behavior: only the first KidZone gets the card, and a card address opened later in the same tab does nothing
  // (frontend/apps/crates/entry/kids/src/router.rs:16-24, PB-Q-kids-kidzone-07).
  let { card } = props;
  const takeCard = (): string | null => {
    const taken = card;
    card = null;
    return taken;
  };
  return (
    <main>
      <Switch>
        <Match when={emitted(page)} keyed>
          {({ route }) => {
            if (route === undefined) return undefined;
            return route === "Family" ? <FamilyPage /> : <KidZonePage code={route.StudentCode} takeCard={takeCard} />;
          }}
        </Match>
      </Switch>
    </main>
  );
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. This bundle has no overlay container. */
export async function startKids(): Promise<void> {
  loadFontAwesome();
  // Before anything that measures visits can read the address.
  const card = takeCardToken();
  await init();
  render(
    () => (
      <CrashBoundary>
        <KidsRouter card={card} />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
