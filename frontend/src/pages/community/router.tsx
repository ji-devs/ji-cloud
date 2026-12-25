// The community bundle's pages by URL, in the frame with the title, the navigation and the search
// (frontend/apps/crates/entry/community/src/{lib,dom}.rs).
//
// Consumers: entries/community. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CommunityRoute } from "../../contract/index";
import { event as analyticsEvent } from "../../lib/analytics";
import { unwrapSome } from "../../lib/crash";
import { init } from "../../lib/init";
import { onCapture } from "../../lib/listen";
import { emitted, routedEffect, routedMemo } from "../../lib/routed";
import { linkProps, routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { CrashBoundary } from "../../ui/crash-boundary";
import { FaButton } from "../../ui/fa-button/fa-button";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { PageHeader } from "../../ui/page-header/page-header";
import { CircleDetails } from "./circle-details/circle-details";
import { CommunityMain } from "./community-main";
import { CommunityNav } from "./community-nav";
import { CommunitySearchBar } from "./community-search-bar";
import { CommunityLanding } from "./landing/community-landing";
import { CirclesList } from "./lists/circles-list";
import { CoursesList } from "./lists/courses-list";
import { LoadFailed } from "./load-failed";
import { MembersList } from "./lists/members-list";
import { MemberDetails } from "./member-details/member-details";
import { pageFailure } from "./request-failed";
import { CommunitySearch } from "./search/community-search";
import { createCommunityState, onSearchClick, type CommunityState } from "./state";

const STR_TITLE = "Community";
const STR_SEARCH = "Search Jigzi Community";

interface CommunityPage {
  readonly route: CommunityRoute;
}

function pageOf(route: CommunityRoute, state: CommunityState): JSX.Element {
  if (route === "Landing") return <CommunityLanding />;
  if (route === "Courses") return <CoursesList />;
  if ("Search" in route) return <CommunitySearch query={route.Search} />;
  if ("Members" in route) return route.Members === "List" ? <MembersList /> : <MemberDetails memberId={route.Members.Member} />;
  return route.Circles === "List" ? <CirclesList /> : <CircleDetails community={state} circleId={route.Circles.Circle} />;
}

export function CommunityRouter(): JSX.Element {
  analyticsEvent("Community Loaded");
  const state = createCommunityState();
  const url = routerUrlSignal();
  // Boxed: every URL change mounts a new page.
  // Legacy behavior: a malformed id in the URL is a crash (utils/src/routes.rs:506, PB-Q-community-06). A URL under
  // /community that is no route leaves the page empty inside its frame.
  const page = routedMemo<CommunityPage | undefined>(() => {
    const route = routeFromUrl(url());
    return typeof route === "object" && "Community" in route ? { route: route.Community } : undefined;
  });
  // Legacy behavior: nothing clears the box when another page is opened (frontend/apps/crates/entry/community/src/dom.rs:86-88,
  // PB-Q-community-03).
  routedEffect(
    () => page(),
    (shown) => {
      pageFailure.setNeq(false);
      if (shown !== undefined && typeof shown.route === "object" && "Search" in shown.route) state.q.set(shown.route.Search.q);
    },
  );
  const search = (): void => onSearchClick(state);
  return (
    <CommunityMain
      jigziHeader={<PageHeader activePage="community" host={{ "data-slot": "jigzi-header" }} />}
      titleSlot={
        <a data-slot="title" {...linkProps({ Community: "Landing" })}>
          {STR_TITLE}
        </a>
      }
      nav={<CommunityNav route={emitted(page)?.route} />}
      searchBar={
        <form
          data-slot="search-bar"
          ref={onCapture(
            "submit",
            (event) => {
              event.preventDefault();
              search();
            },
            { passive: false },
          )}
        >
          <CommunitySearchBar
            searchInput={
              <input
                data-slot="search-input"
                type="search"
                placeholder={STR_SEARCH}
                value={state.q.signal()}
                ref={(element) => onCapture("input", () => state.q.set(element.value))(element)}
              />
            }
            searchButton={<FaButton icon="fa-solid fa-magnifying-glass" host={{ "data-slot": "search-button", ref: onCapture("click", search) }} />}
          />
        </form>
      }
    >
      <Show when={emitted(page)} keyed>
        {(shown) => (
          <Show when={!pageFailure.signal()} fallback={<LoadFailed onRetry={() => pageFailure.set(false)} />}>
            {pageOf(shown.route, state)}
          </Show>
        )}
      </Show>
    </CommunityMain>
  );
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startCommunity(): Promise<void> {
  loadFontAwesome();
  await init();
  render(
    () => (
      <CrashBoundary>
        <CommunityRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
