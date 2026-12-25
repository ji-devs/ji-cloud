// The signed-in user and the session flows that are not a page: the profile the page loaded at start
// (frontend/apps/crates/utils/src/init/user.rs), the login success step every login path ends in
// (entry/user/src/login/actions.rs do_success), the redirect to the login page (utils/src/window.rs
// navigate_to_login) and logout (components/src/page_header/actions.rs logout).
//
// Owns: the page-wide user profile (USER in user.rs) and its derived reads. The CSRF token itself is in
// lib/storage; the 401/403 redirect to /user/no-auth is in the typed client (lib/api). Consumers: every bundle's
// start (initUser), the page header (user, logout), the user bundle (login, register, oauth, settings, school
// start, subscribe), the asset editor and player (refreshUser, plan and play counts), the admin users table.
// Cases: auth.test.ts.
import { createSignal, type Accessor } from "solid-js";
import type { Client, PlanTier, PlanType, Route, SchoolId, SubscriptionStatus, UserId, UserProfile } from "../contract/index";
import { api } from "./api";
import { rethrowIfCrash, unwrapJi } from "./crash";
import { setSignedIn, takeReturnPage } from "./return-page";
import { routeToString } from "./routes";
import { deleteCsrfToken, saveCsrfToken } from "./storage";

/** components/src/page_header/actions.rs:33. */
export const STR_LOGOUT_ERROR = "Error logging out!";

/** What the session flows need from the page; tests supply doubles. */
export interface AuthEnv {
  readonly client: Pick<Client, "withAuth" | "withAuthStatus">;
  /** window.location's origin, pathname and search at the time of the call. */
  location(): { origin: string; pathname: string; search: string };
  /** location.set_href: a full navigation. */
  assign(href: string): void;
  /** window.alert_with_message; its result is ignored. */
  alert(message: string): void;
}

/** The environment of a real page: the shared client and the window. */
export function createBrowserAuthEnv(): AuthEnv {
  return {
    client: api,
    location: () => ({ origin: window.location.origin, pathname: window.location.pathname, search: window.location.search }),
    assign: (href) => {
      window.location.href = href;
    },
    alert: (message) => window.alert(message),
  };
}

// ---------- the user (init/user.rs) ----------

// USER is a OnceCell<Mutable<Option<UserProfile>>>: unset until init, then None (signed out) or the profile.
// `currentUser` is the synchronous read (lock_ref sees a write at once); the signal is the reactive read, which in
// Solid 2 sees a write after the next flush. Mutable::set notifies even for the same value, hence equals: false.
const RETRY_WAITS_MS = [500, 1_500];

let initialized = false;
let currentUser: UserProfile | null = null;
const [userSignal, setUserSignal] = createSignal<UserProfile | null>(null, { equals: false });

/** get_user_mutable: before initUser has run, USER.get() is None and unwrap_ji crashes (user.rs:39-41). */
function requireInit(): void {
  unwrapJi(initialized ? true : undefined);
}

/**
 * Asks once per page start who is signed in, without the 401/403 redirect. An answer that is no answer to that (no
 * connection, a server error) is asked for again a few times; then the page starts as for a visitor.
 */
export async function initUser(env: Pick<AuthEnv, "client">): Promise<void> {
  let { result, status } = await env.client.withAuthStatus("user.profile.Get", {});
  for (const wait of RETRY_WAITS_MS) {
    if (result.ok || (status !== 0 && status < 500)) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    ({ result, status } = await env.client.withAuthStatus("user.profile.Get", {}));
  }
  if (initialized) return;
  initialized = true;
  writeUser(result.ok ? result.value : null);
}

/** user::refresh (user.rs:31-37): with the 401/403 redirect; an Err leaves the user as it was. */
export async function refreshUser(env: Pick<AuthEnv, "client">): Promise<void> {
  const result = await env.client.withAuth("user.profile.Get", {});
  if (result.ok) setUser(result.value);
}

function writeUser(user: UserProfile | null): void {
  currentUser = user;
  setSignedIn(user !== null);
  setUserSignal(user);
}

/** get_user_mutable().set(...) (user.rs:39, entry/user school_start and subscribe2 actions). */
export function setUser(user: UserProfile | null): void {
  requireInit();
  writeUser(user);
}

/** get_user_cloned (user.rs:43-45). */
export function getUser(): UserProfile | null {
  requireInit();
  return currentUser;
}

/** The reactive read of get_user_mutable().signal_cloned(). Calling it before initUser crashes, as get_user_mutable did. */
export function userSignalOf(): Accessor<UserProfile | null> {
  requireInit();
  return userSignal;
}

/** is_user_set (user.rs:47-49). */
export function isUserSet(): boolean {
  return getUser() !== null;
}

/** get_user_id (user.rs:51-53). */
export function getUserId(): UserId | null {
  return getUser()?.id ?? null;
}

/** get_school_id (user.rs:55-64). */
export function getSchoolId(): SchoolId | null {
  return getUser()?.account_summary?.school_id ?? null;
}

/** get_plan_type (user.rs:66-75). */
export function getPlanType(): PlanType | null {
  return getUser()?.account_summary?.plan_type ?? null;
}

/** plan_type_signal (user.rs:77-82). */
export function planTypeSignal(): Accessor<PlanType | null> {
  const user = userSignalOf();
  return () => user()?.account_summary?.plan_type ?? null;
}

/** get_user_email (user.rs:84-87). */
export function getUserEmail(): string | null {
  return getUser()?.email ?? null;
}

/** SubscriptionStatus::is_valid (shared/rust/src/domain/billing.rs:388-390). */
function isValidSubscription(status: SubscriptionStatus): boolean {
  return status === "Active" || status === "Canceled";
}

/** get_plan_tier (user.rs:89-99): an invalid subscription reads as Free; no user or no summary is PlanTier::default(). */
export function getPlanTier(): PlanTier {
  const summary = getUser()?.account_summary;
  // A null account_summary decodes to None (shared/rust/src/domain/user.rs:317-320) and reads as Free too.
  if (summary == null) return "Free";
  if (summary.subscription_status !== null && !isValidSubscription(summary.subscription_status)) return "Free";
  return summary.plan_tier;
}

/** with_user (user.rs:101-103): `undefined` is None. */
export function withUser<T>(f: (user: UserProfile) => T): T | undefined {
  const user = getUser();
  return user === null ? undefined : f(user);
}

// ---------- session flows ----------

/** Keeps the token, then goes to the page the login was asked for: `?redirect=` of the current URL or the remembered one, else the home page. */
export function completeLogin(env: Pick<AuthEnv, "location" | "assign">, csrf: string): void {
  saveCsrfToken(csrf);
  const { origin, search } = env.location();
  const page = takeReturnPage(new URLSearchParams(search).get("redirect") ?? "");
  env.assign(`${origin}${page ?? ""}`);
}

/** navigate_to_login (utils/src/window.rs:3-18): the login page, coming back to the current path and query. */
export function navigateToLogin(env: Pick<AuthEnv, "location" | "assign">): void {
  env.assign(loginHref(env));
}

/** The login page, which leads back to this one. */
export function loginHref(env: Pick<AuthEnv, "location">): string {
  const { origin, pathname, search } = env.location();
  // LoginQuery::redirect (routes.rs:249-254): basic_tried_oauth stays false.
  const route: Route = { User: { Login: { redirect: `${pathname}${search}`, basic_tried_oauth: false } } };
  return `${origin}${routeToString(route)}`;
}

/**
 * logout (components/src/page_header/actions.rs:21-37): DELETE /v1/session with auth, then remove the token; both
 * ok goes to the login page, anything else alerts. The caller shows its loader while this runs.
 */
export async function logout(env: AuthEnv): Promise<void> {
  // A 401/403 here navigates to /user/no-auth and never resumes, so the token stays (PB-Q-_shared-chrome-12).
  const server = await env.client.withAuth("session.Delete", {});
  // While the session lives, the page still needs its token.
  if (server.ok && removeToken()) {
    navigateToLogin(env);
  } else {
    env.alert(STR_LOGOUT_ERROR);
  }
}

/** delete_csrf_token's Result: getting the storage is unwrap_ji'd, remove_item's own failure is the Err (storage.rs:26-30). */
function removeToken(): boolean {
  try {
    deleteCsrfToken();
    return true;
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
}
