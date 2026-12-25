// The four links of the community's navigation (frontend/apps/crates/entry/community/src/dom.rs:116-226).
//
// Consumers: router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import type { CommunityRoute, Route } from "../../contract/index";
import { event as analyticsEvent } from "../../lib/analytics";
import { onCapture } from "../../lib/listen";
import { currentPage } from "../../lib/return-page";
import { onClickGoTo, routeToString } from "../../lib/routes";
import { getUser } from "../../lib/user";
import { FaIcon } from "../../ui/fa-icon/fa-icon";
import { ProfileImage } from "../../ui/profile-image/profile-image";
import { CommunityNavItem } from "./community-nav-item";

const STR_MY_PROFILE = "My profile";
const STR_CIRCLES = "Circles";
const STR_MEMBERS = "Members";
const STR_COURSES = "Courses";

const CIRCLES: Route = { Community: { Circles: "List" } };
const MEMBERS: Route = { Community: { Members: "List" } };
const COURSES: Route = { Community: "Courses" };

/** The click's event, which Mixpanel reads. */
function track(item: string): (element: Element) => void {
  return onCapture("click", () => analyticsEvent("Community Nav Click", { Item: item }));
}

export interface CommunityNavProps {
  /** The page shown; undefined for a URL that is none. */
  route: CommunityRoute | undefined;
}

export function CommunityNav(props: CommunityNavProps): JSX.Element {
  // Legacy behavior: the user is read once, so a new picture shows after a reload only
  // (frontend/apps/crates/entry/community/src/dom.rs:131-141, PB-Q-community-07).
  const user = getUser();
  const isIn = (section: "Circles" | "Members"): boolean => typeof props.route === "object" && section in props.route;
  // Legacy behavior: another member's page is under Members, the user's own under My profile only (dom.rs:210-215,
  // PB-Q-community-54).
  const isOwnPage = (): boolean => {
    const { route } = props;
    if (user === null || typeof route !== "object" || !("Members" in route)) return false;
    return route.Members !== "List" && route.Members.Member === user.id;
  };
  const profile: Route = user === null ? { User: { Login: { redirect: currentPage(), basic_tried_oauth: false } } } : { Community: { Members: { Member: user.id } } };
  const icon = (name: string): JSX.Element => <FaIcon icon={name} />;
  return (
    <nav data-slot="nav">
      <CommunityNavItem
        label={STR_MY_PROFILE}
        href={routeToString(profile)}
        active={isOwnPage()}
        // Signed out, the link loads the login page.
        host={{ ref: user === null ? track(STR_MY_PROFILE) : [onClickGoTo(profile), track(STR_MY_PROFILE)] }}
      >
        {user === null ? icon("fa-thin fa-user-tie-hair") : <ProfileImage imageId={user.profile_image ?? undefined} givenName={user.given_name} familyName={user.family_name} />}
      </CommunityNavItem>
      <CommunityNavItem label={STR_CIRCLES} href={routeToString(CIRCLES)} active={isIn("Circles")} host={{ ref: [track(STR_CIRCLES), onClickGoTo(CIRCLES)] }}>
        {icon("fa-thin fa-circle-nodes")}
      </CommunityNavItem>
      <CommunityNavItem label={STR_MEMBERS} href={routeToString(MEMBERS)} active={isIn("Members") && !isOwnPage()} host={{ ref: [track(STR_MEMBERS), onClickGoTo(MEMBERS)] }}>
        {icon("fa-thin fa-people-group")}
      </CommunityNavItem>
      {/* Legacy behavior: this one is never shown as active (dom.rs:195-208, PB-Q-community-02). */}
      <CommunityNavItem label={STR_COURSES} href={routeToString(COURSES)} host={{ ref: [track(STR_COURSES), onClickGoTo(COURSES)] }}>
        {icon("fa-thin fa-clapperboard-play")}
      </CommunityNavItem>
    </nav>
  );
}
