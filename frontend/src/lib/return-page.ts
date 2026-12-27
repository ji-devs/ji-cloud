// The page to come back to after logging in or signing up.
//
// Owns: the "return-page" value of localStorage. It is there and not in the address, because Google's pages and the link
// in the confirmation email, which opens in a new tab, lie between.
// Consumers: lib/api, lib/auth, the page header, the player's login popup, the login and registration pages.
// Cases: return-page.test.ts.
import { STORAGE_KEY_RETURN_PAGE, type Route } from "../contract/index";
import { rethrowIfCrash } from "./crash";
import { NO_AUTH_ROUTE, redirect } from "./routes";

/** Someone who gave up should not land on an old page much later. */
const VALID_MS = 60 * 60 * 1000;

/** Whether it is a path of this site: text right behind the origin could otherwise make it another host. Browsers drop tabs and line breaks. */
function isPath(page: string): boolean {
  return /^\/(?![/\\])/.test(page) && !/[\t\n\r]/.test(page);
}

/** Whether it is a page to come back to: not the home page, where one lands anyway, and not a step of signing in. */
function isWorthReturning(page: string): boolean {
  if (!isPath(page) || page === "/") return false;
  return !page.startsWith("/user/") || /^\/user\/(settings|likes|pictures|school-|subscribe|connect-app)/.test(page);
}

/** Without storage one lands on the home page. */
function withStorage<T>(use: (storage: Storage) => T): T | undefined {
  try {
    return use(window.localStorage);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

export function currentPage(): string {
  return `${window.location.pathname}${window.location.search}`;
}

export function rememberPage(page: string = currentPage()): void {
  if (isWorthReturning(page)) withStorage((storage) => storage.setItem(STORAGE_KEY_RETURN_PAGE, JSON.stringify({ page, at: Date.now() })));
  else forgetPage();
}

export function forgetPage(): void {
  withStorage((storage) => storage.removeItem(STORAGE_KEY_RETURN_PAGE));
}

export function rememberedPage(): string | undefined {
  return withStorage((storage) => {
    const stored: unknown = JSON.parse(storage.getItem(STORAGE_KEY_RETURN_PAGE) ?? "null");
    if (typeof stored !== "object" || stored === null) return undefined;
    const page: unknown = Reflect.get(stored, "page");
    const at: unknown = Reflect.get(stored, "at");
    if (typeof page !== "string" || typeof at !== "number") return undefined;
    return isWorthReturning(page) && Math.abs(Date.now() - at) < VALID_MS ? page : undefined;
  });
}

/** The page to go to once someone is signed in: the one the login page was opened for, or the remembered one. It counts once. */
export function takeReturnPage(asked: string = ""): string | undefined {
  const remembered = rememberedPage();
  forgetPage();
  return isPath(asked) ? asked : remembered;
}

/** The login page, from another step of signing in: it goes on to the same page. */
export function loginRoute(basicTriedOauth = false): Route {
  return { User: { Login: { redirect: rememberedPage() ?? "", basic_tried_oauth: basicTriedOauth } } };
}

/** Told by lib/auth, which imports this file. */
let isSignedIn = false;

export function setSignedIn(signedIn: boolean): void {
  isSignedIn = signedIn;
}

/**
 * The page asks to log in. One that a signed-in user is not allowed to see (403) is not worth coming back to. Some
 * requests, such as those of the galleries, answer 403 to a visitor who is not signed in too.
 */
export function redirectToNoAuth(status: number, navigate?: (href: string) => void): void {
  if (status === 401 || !isSignedIn) rememberPage();
  else forgetPage();
  redirect(NO_AUTH_ROUTE, navigate);
}
