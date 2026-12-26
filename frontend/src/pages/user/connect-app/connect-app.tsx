// Where an AI app such as Claude sends a person to ask for access to their account.
//
// The app chose its own name, so the page also says which site gets the access.
// Consumers: pages/user/router.tsx. Cases: connect-app.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import type { ConnectedAppRequest, ConnectedAppRequestResponse } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { redirectToNoAuth } from "../../../lib/return-page";
import { routedOnCleanup } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { AuthPage } from "../auth-page";
import { approve, loadApp } from "./actions";
import styles from "./connect-app.module.css";
import { createConnectAppState, type ConnectAppState } from "./state";

const STR_TITLE = (name: string): string => `Connect ${name} to Jigzi?`;
const STR_ACCESS = "Access goes to";
const STR_COMPUTER = "An app on this computer";
const STR_ACCOUNT = "Your account";
const STR_CAN = (name: string): string => `${name} can`;
const STR_CAN_LIST = ["See your JIGs, and change their drafts", "Make new JIGs, with pictures and Custom Activities"];
const STR_CANNOT = "It can’t";
const STR_CANNOT_LIST = ["Publish a JIG, or delete one. That stays with you.", "See your students, your classes or your password"];
const STR_WARNING = (name: string): string => `Only go on if you just asked ${name} to connect. You can end its access any time, in your settings.`;
const STR_CONNECT = "Connect";
const STR_DENY = "Don’t connect";
const STR_REFUSED = "This app can’t be connected";
const STR_REFUSED_REASON = "Go back to the app and try again.";
const STR_HOME = "Go to the home page";
const STR_DONE = (name: string): string => `${name} is connected`;
const STR_DONE_NEXT = (name: string): string => `You can go back to ${name} and close this page.`;

const SIDE_IMAGE = "entry/user/side/main.webp";

export interface ConnectAppPageProps {
  /** Both read once. */
  readonly request: ConnectedAppRequest;
  /** Leaves for the app; another one in tests. */
  readonly goTo?: (href: string) => void;
}

/** Signed out, nothing but the way to the sign-in page, which comes back here. */
export function ConnectAppPage(props: ConnectAppPageProps): JSX.Element {
  const user = getUser();
  if (user === null) {
    redirectToNoAuth(401);
    return null;
  }
  return <ConnectApp state={createConnectAppState(props.request)} email={user.email} goTo={props.goTo ?? ((href) => window.location.assign(href))} />;
}

function ConnectApp(props: { readonly state: ConnectAppState; readonly email: string; readonly goTo: (href: string) => void }): JSX.Element {
  const { state } = props;
  loadApp(state);
  routedOnCleanup(() => state.loader.cancel());
  return (
    <div data-component="ConnectApp">
      <Show when={state.step.signal()} keyed>
        {(step) => (
          <Switch>
            <Match when={step.kind === "Loading"}>
              <WindowLoaderBlock visible />
            </Match>
            <Match when={step.kind === "Lost"}>
              <PageFailed onRetry={() => loadApp(state)} />
            </Match>
            <Match when={step.kind === "Refused" && step}>
              {(refused) => (
                <Message title={STR_REFUSED} text={refused().reason ?? STR_REFUSED_REASON}>
                  <ButtonRect color="blue" kind="outline" href="/">
                    {STR_HOME}
                  </ButtonRect>
                </Message>
              )}
            </Match>
            <Match when={step.kind === "Done" && step}>{(done) => <Message title={STR_DONE(done().name)} text={STR_DONE_NEXT(done().name)} />}</Match>
            <Match when={step.kind === "Asking" && step}>{(asking) => <Question state={state} email={props.email} goTo={props.goTo} app={asking().app} />}</Match>
          </Switch>
        )}
      </Show>
    </div>
  );
}

function Message(props: { readonly title: string; readonly text: string; readonly children?: JSX.Element }): JSX.Element {
  return (
    <AuthPage img={SIDE_IMAGE}>
      <div class={styles["main"]} role="status">
        <h1 class={styles["title"]}>{props.title}</h1>
        <p class={styles["text"]}>{props.text}</p>
        <div>{props.children}</div>
      </div>
    </AuthPage>
  );
}

function Question(props: { readonly state: ConnectAppState; readonly email: string; readonly goTo: (href: string) => void; readonly app: ConnectedAppRequestResponse }): JSX.Element {
  const { state, app } = props;
  return (
    <AuthPage img={SIDE_IMAGE}>
      <div class={styles["main"]}>
        <h1 class={styles["title"]}>{STR_TITLE(app.name)}</h1>
        <dl class={styles["who"]}>
          <dt>{STR_ACCESS}</dt>
          <dd data-testid="connectApp.site">{app.site ?? STR_COMPUTER}</dd>
          <dt>{STR_ACCOUNT}</dt>
          <dd>{props.email}</dd>
        </dl>
        <Rights title={STR_CAN(app.name)} icon="fa-solid fa-check" items={STR_CAN_LIST} />
        <Rights title={STR_CANNOT} icon="fa-solid fa-xmark" items={STR_CANNOT_LIST} />
        <p class={styles["text"]}>{STR_WARNING(app.name)}</p>
        <div class={styles["buttons"]}>
          <ButtonRect disabled={state.loader.isLoading()} testId="connectApp.connect" host={{ ref: onCapture("click", () => approve(state, app.name, props.goTo)) }}>
            {STR_CONNECT}
          </ButtonRect>
          <ButtonRect color="blue" kind="text" href={app.denyUrl} testId="connectApp.deny">
            {STR_DENY}
          </ButtonRect>
        </div>
      </div>
    </AuthPage>
  );
}

function Rights(props: { readonly title: string; readonly icon: string; readonly items: readonly string[] }): JSX.Element {
  return (
    <section>
      <h2 class={styles["heading"]}>{props.title}</h2>
      <ul class={styles["rights"]}>
        <For each={props.items}>
          {(item) => (
            <li>
              <FaIcon icon={props.icon} host={{ class: styles["icon"] }} />
              {item}
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
