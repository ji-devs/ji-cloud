// The page header: logo, main navigation (a hamburger menu up to 1024px), the Plans button, the home page's Student
// Code tab, and the signed-in user's profile menu or the Sign up and Login buttons.
//
// Owns: components/src/page_header and the element it renders, elements/src/core/page-header/page-header.ts.
// Consumers: the home, help, pricing, studio, gallery, community, classroom, user and admin pages.
import type { JSX } from "@solidjs/web";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import type { Route, UserProfile } from "../../contract/index";
import { event as analyticsEvent } from "../../lib/analytics";
import { createAsyncLoader } from "../../lib/async-loader";
import { createBrowserAuthEnv, logout, navigateToLogin } from "../../lib/auth";
import { onCapture, onWindow } from "../../lib/listen";
import { canCreateCodes } from "../../lib/paywall";
import { rememberPage } from "../../lib/return-page";
import { routedOnCleanup, routedOnSettled } from "../../lib/routed";
import { routeToString } from "../../lib/routes";
import { getLocalStorage } from "../../lib/storage";
import { getUser } from "../../lib/user";
import { ButtonRect } from "../button-rect/button-rect";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { dialogComingSoon, dialogLimit } from "../paywall-dialog/paywall-dialog";
import { ProfileImage } from "../profile-image/profile-image";
import { showBetaTooltipOnce } from "./beta-tooltip";
import { PageHeaderLink } from "./page-header-link";
import { PageHeaderProfile } from "./page-header-profile";
import { PageHeaderStudentCode } from "./page-header-student-code";
import styles from "./page-header.module.css";

const STR_SIGN_UP = "Sign up";
const STR_LOGIN = "Login";
const STR_LOGOUT = "Logout";
const STR_ADMIN = "Admin";
const STR_PRICING = "Plans";
const STR_ACCOUNT = "Account";
const STR_PROFILE = "Profile";
const STR_MY_JIGS = "My JIGs";
const STR_MY_PLAYLISTS = "My playlists";
const STR_MY_RESOURCES = "My resources";
const STR_CLASSES = "My classes";
const STR_CLASSMATE = "ClassMate";
const STR_LIKES = "My likes";
const STR_MAIN_NAVIGATION = "Main navigation";
const STR_CODES_PAYWALL = `
                        Looking to use our scoring and tracking functionality?
                        Upgrade now for UNLIMITED sharing options.
                    `;

const STR_CLASSMATE_SOON = `
                        ClassMate is coming soon!
                        It will give your students their own place to play and create.
                    `;

/** PageLinks of components/src/page_header/state.rs, by its kind_str. */
export type PageLink = "home" | "content" | "create" | "community" | "about";

/** PageLinks::iter with route() and target() (state.rs:58-103). */
const PAGE_LINKS: readonly { readonly kind: PageLink; readonly href: string; readonly target: "_self" | "_blank" }[] = [
  { kind: "home", href: routeToString({ Home: "Home" }), target: "_self" },
  { kind: "content", href: routeToString({ Home: { Search: null } }), target: "_self" },
  { kind: "create", href: routeToString({ Asset: "Studio" }), target: "_self" },
  { kind: "community", href: routeToString({ Community: "Landing" }), target: "_self" },
  { kind: "about", href: "https://www.jewishinteractive.org/ji-about-us", target: "_blank" },
];

const PRICING_ROUTE: Route = { Home: { Pricing: "Individual" } };

/** The width at and below which the navigation is a menu; the CSS module has the same number. */
const MOBILE_QUERY = "(max-width: 1024px)";

export interface PageHeaderProps {
  /** PageHeaderConfig.active_page; read once. */
  readonly activePage?: PageLink;
  /** PageHeaderConfig.slot is `host={{ "data-slot": "header" }}`. */
  readonly host?: HostProps;
}

export function PageHeader(props: PageHeaderProps): JSX.Element {
  showBetaTooltipOnce(getLocalStorage());
  // Legacy behavior: the user is read once, so a later profile edit does not show in the header
  // (components/src/page_header/actions.rs:13-19, PB-Q-_shared-chrome-23).
  const user = getUser();
  const isAdmin = user !== null && (user.scopes ?? []).includes("Admin");

  const [navOpen, setNavOpen] = createSignal(false);
  const linksId = createUniqueId();
  let nav: HTMLElement | undefined;
  let menuButton: HTMLButtonElement | undefined;

  const closeNav = (): void => {
    setNavOpen(false);
  };
  const closeOutside = (event: Event): void => {
    if (nav !== undefined && !event.composedPath().includes(nav)) closeNav();
  };
  onWindow("pointerdown", closeOutside);
  onWindow("focusin", closeOutside);
  routedOnSettled(() => {
    const mobile = window.matchMedia(MOBILE_QUERY);
    mobile.addEventListener("change", closeNav);
    return () => mobile.removeEventListener("change", closeNav);
  });

  const root = hostAttrs("PageHeader", styles["host"], () => props.host);
  return (
    <span {...root} data-admin={isAdmin ? "" : undefined}>
      <a class={styles["logoAnchor"]} href="/">
        <ImgUi path="core/page-header/logo.svg" host={{ class: styles["logo"] }} />
      </a>
      <nav
        class={styles["nav"]}
        ref={(element) => (nav = element)}
        onKeyDown={(event) => {
          if (navOpen() && event.key === "Escape") {
            setNavOpen(false);
            menuButton?.focus();
          }
        }}
      >
        <button
          class={styles["menuButton"]}
          type="button"
          ref={(element) => (menuButton = element)}
          aria-label={STR_MAIN_NAVIGATION}
          aria-controls={linksId}
          aria-expanded={navOpen() ? "true" : "false"}
          onClick={() => setNavOpen((open) => !open)}
        >
          <span class={styles["menuButtonBar"]} aria-hidden="true" />
        </button>
        <div id={linksId} data-shadow class={styles["links"]} data-open={navOpen() ? "" : undefined} onClick={() => setNavOpen(false)}>
          <For each={PAGE_LINKS}>
            {(link) => (
              <PageHeaderLink
                kind={link.kind}
                active={props.activePage === link.kind}
                href={link.href}
                target={link.target}
                host={{ "data-slot": "links", ref: onCapture("click", () => analyticsEvent("Header Click", { "Header Kind": link.kind })) }}
              />
            )}
          </For>
        </div>
      </nav>
      <div class={styles["donate"]}>
        <ButtonRect
          color="green"
          size="regular"
          href={routeToString(PRICING_ROUTE)}
          host={{ "data-slot": "donate", ref: onCapture("click", () => analyticsEvent("Pricing Click")) }}
        >
          {STR_PRICING}
        </ButtonRect>
      </div>
      <div class={styles["studentCode"]}>
        <Show when={props.activePage === "home"}>
          <PageHeaderStudentCode host={{ "data-slot": "student-code" }} />
        </Show>
      </div>
      <div class={styles["end"]}>
        <div class={styles["user"]}>{user === null ? <LoggedOut /> : <LoggedIn user={user} isAdmin={isAdmin} />}</div>
      </div>
      {/* Legacy behavior: nothing fills this tab, so it stays an empty box (page-header.ts:267-269, PB-Q-_shared-chrome-22). */}
      <span class={styles["beta"]} />
    </span>
  );
}

function LoggedOut(): JSX.Element {
  return (
    <>
      {/* Legacy behavior: "black" has no colour rule, so the text keeps the inherited colour
          (components/src/page_header/dom.rs:285, PB-Q-_shared-chrome-68). */}
      <ButtonRect
        kind="text"
        color="black"
        href={routeToString({ User: { Register: { login_before_register: false } } })}
        host={{
          "data-slot": "user",
          ref: onCapture("click", () => {
            rememberPage();
            analyticsEvent("Header Signup Click");
          }),
        }}
      >
        {STR_SIGN_UP}
      </ButtonRect>
      {/* Legacy behavior: the href has no redirect, a plain click adds one, and the event is sent after the
          navigation has started (dom.rs:292-307, PB-Q-_shared-chrome-24). */}
      <ButtonRect
        kind="text"
        color="black"
        href={routeToString({ User: { Login: { redirect: "", basic_tried_oauth: false } } })}
        host={{
          "data-slot": "user",
          ref: onCapture(
            "click",
            (event) => {
              event.preventDefault();
              navigateToLogin(createBrowserAuthEnv());
              analyticsEvent("Header Login Click");
            },
            { passive: false },
          ),
        }}
      >
        {STR_LOGIN}
      </ButtonRect>
    </>
  );
}

/** One line of the dropdown: an icon and a text, both cells of the dropdown's grid. */
function MenuLink(props: { slot: "user-links" | "setting-links"; route: Route; icon: JSX.Element; text: string; ref?: (element: HTMLElement) => void }): JSX.Element {
  return (
    <a data-slot={props.slot} href={routeToString(props.route)} target="_top" ref={(element) => props.ref?.(element)}>
      {props.icon}
      {props.text}
    </a>
  );
}

function LoggedIn(props: { user: UserProfile; isAdmin: boolean }): JSX.Element {
  const loader = createAsyncLoader();
  // The logout task holds no clone of the header's state, so dropping the header aborts it (page_header/actions.rs:21-37).
  routedOnCleanup(() => loader.cancel());
  const startLogout = (): void => {
    loader.load((step, client) =>
      logout({ ...createBrowserAuthEnv(), client: { withAuth: (...args) => step(client.withAuth(...args)), withAuthStatus: client.withAuthStatus } }),
    );
    analyticsEvent("Header Logout Click");
  };
  const hasClassmate = props.isAdmin || (props.user.scopes ?? []).includes("ClassMate");
  const image = (slot: "profile-image" | "overlay-profile-image"): JSX.Element => (
    <ProfileImage
      imageId={props.user.profile_image ?? undefined}
      givenName={props.user.given_name}
      familyName={props.user.family_name}
      host={{ "data-slot": slot }}
    />
  );
  return (
    <PageHeaderProfile
      host={{ "data-slot": "user", "data-testid": "header.profile" }}
      name={props.user.given_name}
      email={props.user.email}
      help={
        <a data-slot="help" href="/home/help" ref={onCapture("click", () => analyticsEvent("Help Center Click"))}>
          <ImgUi path="core/page-header/icon-help.svg" host={{ style: { width: "20px", height: "20px" } }} />
        </a>
      }
      logout={
        <ButtonRect kind="outline" size="regular" color="blue" host={{ "data-slot": "logout", ref: onCapture("click", startLogout) }}>
          {STR_LOGOUT}
        </ButtonRect>
      }
      profileImage={image("profile-image")}
      overlayProfileImage={image("overlay-profile-image")}
      userLinks={
        <>
          <MenuLink slot="user-links" route={{ Asset: "JigGallery" }} icon={<ImgUi path="core/page-header/jig-icon.svg" />} text={STR_MY_JIGS} />
          <MenuLink slot="user-links" route={{ Asset: "PlaylistGallery" }} icon={<ImgUi path="core/page-header/nav-icon-assets.svg" />} text={STR_MY_PLAYLISTS} />
          <MenuLink slot="user-links" route={{ Asset: "ResourceGallery" }} icon={<ImgUi path="core/page-header/nav-icon-resource.svg" />} text={STR_MY_RESOURCES} />
          {/* Legacy behavior: only the click is stopped; the href still opens the page in a new tab
              (dom.rs:199-216, PB-Q-_shared-chrome-28). */}
          <MenuLink
            slot="user-links"
            route={{ Classroom: { Codes: "Jigs" } }}
            icon={<ImgUi path="core/page-header/nav-icon-classes.svg" />}
            text={STR_CLASSES}
            ref={onCapture(
              "click",
              (event) => {
                if (canCreateCodes()) return;
                event.preventDefault();
                dialogLimit(STR_CODES_PAYWALL);
              },
              { passive: false },
            )}
          />
          {/* The icon is wider than it is tall, and the menu's icon column is 18px.
              Legacy behavior: only the click is stopped, so a new tab opens the page all the same
              (components/src/page_header/dom.rs:217-236, PB-Q-_shared-chrome-28). */}
          <MenuLink
            slot="user-links"
            route={{ Classroom: "Home" }}
            icon={<FaIcon icon="fa-light fa-chalkboard-user" host={{ style: { "font-size": "14px" } }} />}
            text={STR_CLASSMATE}
            ref={onCapture(
              "click",
              (event) => {
                if (hasClassmate) return;
                event.preventDefault();
                dialogComingSoon(STR_CLASSMATE_SOON);
              },
              { passive: false },
            )}
          />
          <MenuLink slot="user-links" route={{ User: "Likes" }} icon={<ImgUi path="core/page-header/nav-icon-likes.svg" />} text={STR_LIKES} />
        </>
      }
      settingLinks={
        <>
          <MenuLink slot="setting-links" route={{ Community: { Members: { Member: props.user.id } } }} icon={<FaIcon icon="fa-light fa-user" />} text={STR_PROFILE} />
          <MenuLink slot="setting-links" route={{ User: "Settings" }} icon={<FaIcon icon="fa-light fa-gear" />} text={STR_ACCOUNT} />
        </>
      }
      admin={
        props.isAdmin ? (
          <a data-slot="admin" href={routeToString({ Admin: "Landing" })} target="_top">
            {STR_ADMIN}
          </a>
        ) : null
      }
    />
  );
}
