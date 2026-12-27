// The user bundle's pages by URL (frontend/apps/crates/entry/user/src/router.rs).
// Consumers: entries/user. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { UserRoute } from "../../contract/index";
import { unwrapSome } from "../../lib/crash";
import { init } from "../../lib/init";
import { emitted, routedMemo } from "../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../lib/routes";
import { loadCsrfToken } from "../../lib/storage";
import { getUser } from "../../lib/user";
import { CrashBoundary } from "../../ui/crash-boundary";
import { loadFontAwesome } from "../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../ui/overlay-container/overlay-container";
import { ConnectAppPage } from "./connect-app/connect-app";
import { SendEmailConfirmationPage } from "./email/confirmation/confirmation";
import { validEmail } from "./email-handler";
import { VerifyEmailPage } from "./email/verify/verify";
import { LikesPage } from "./likes/likes";
import { PicturesPage } from "./pictures/pictures";
import { LoginPage } from "./login/login";
import { NoPage } from "./no-page";
import { OauthPage } from "./oauth/oauth";
import { RegisterPage, RegisterStepsPage } from "./register/register";
import { PasswordResetPage } from "./reset-password/reset-password";
import { SchoolEndPage } from "./school-end/school-end";
import { SchoolStartPage } from "./school-start/school-start";
import { SettingsPage } from "./settings/settings";
import { preloadStripe } from "./subscribe1/stripe-js";
import { Subscribe1Page } from "./subscribe1/subscribe1";
import { Subscribe2Page } from "./subscribe2/subscribe2";
import { WelcomePage } from "./welcome/welcome";

interface ShownPage {
  /** undefined for an address that is no page. */
  readonly route: UserRoute | undefined;
}

export function UserRouter(): JSX.Element {
  const url = routerUrlSignal();
  // Boxed: every URL change mounts a new page, also when the route is the same.
  const page = routedMemo<ShownPage>(() => {
    const route = routeFromUrl(url());
    return typeof route === "object" && "User" in route ? { route: route.User } : { route: undefined };
  });
  return (
    <main>
      <Show when={emitted(page)} keyed>
        {(shown) => pageOf(shown.route)}
      </Show>
      <OverlayContainer />
    </main>
  );
}

/** A registration goes on with the session that the server gave; without one, or with an account, there is nothing to go on with. */
const isSignedInAtAll = (): boolean => getUser() !== null || loadCsrfToken() !== undefined;

function pageOf(route: UserRoute | undefined): JSX.Element {
  if (route === undefined) return <NoPage />;
  switch (route) {
    case "NoAuth":
      return <LoginPage basicTriedOauth={false} />;
    case "Settings":
      return <SettingsPage />;
    case "Likes":
      return <LikesPage />;
    case "Pictures":
      return <PicturesPage />;
    case "SchoolEnd":
      return <SchoolEndPage />;
  }
  if ("Register" in route) return <RegisterPage query={route.Register} />;
  if ("RegisterOauth" in route) return <OauthPage data={route.RegisterOauth} redirectKind="register" />;
  if ("LoginOauth" in route) return <OauthPage data={route.LoginOauth} redirectKind="login" />;
  if ("Login" in route) return <LoginPage basicTriedOauth={route.Login.basic_tried_oauth} redirect={route.Login.redirect} />;
  if ("ContinueRegistration" in route) {
    return isSignedInAtAll() ? <RegisterStepsPage oauthProfile={route.ContinueRegistration} /> : <LoginPage basicTriedOauth={false} />;
  }
  if ("ConnectApp" in route) return <ConnectAppPage request={route.ConnectApp} />;
  if ("SendEmailConfirmation" in route) return !validEmail(route.SendEmailConfirmation) ? <NoPage /> : <SendEmailConfirmationPage email={route.SendEmailConfirmation} />;
  if ("VerifyEmail" in route) return <VerifyEmailPage token={route.VerifyEmail} />;
  if ("PasswordReset" in route) return <PasswordResetPage token={route.PasswordReset} />;
  if ("SchoolStart" in route) return !route.SchoolStart[0].startsWith("School") ? <NoPage /> : <SchoolStartPage planType={route.SchoolStart[0]} promo={route.SchoolStart[1]} />;
  if ("Subscribe1" in route) return <Subscribe1Page planType={route.Subscribe1[0]} promo={route.Subscribe1[1]} />;
  if ("Subscribe2" in route) return <Subscribe2Page planType={route.Subscribe2[0]} params={route.Subscribe2[1]} promo={route.Subscribe2[2]} />;
  return !isSignedInAtAll() ? <LoginPage basicTriedOauth={false} /> : <WelcomePage subscribed={route.Welcome.subscribed} />;
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startUser(): Promise<void> {
  // On every page of this bundle, not only the paying one: the package adds its script when it is imported.
  preloadStripe();
  loadFontAwesome();
  await init();
  render(
    () => (
      <CrashBoundary>
        <UserRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
