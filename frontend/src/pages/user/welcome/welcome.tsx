// The page after a registration or a payment, at /user/welcome: what the plan is, and where to go next
// (frontend/apps/crates/entry/user/src/welcome, elements/src/entry/user/register-complete/pages/landing.ts).
// Legacy behavior: the user is the one the page was loaded with, so right after a registration there is none and the text is
// the general one (welcome/dom.rs:54-60, PB-Q-user-auth-41).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { PlanType } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import { mediaUi } from "../../../lib/path";
import { routeToString } from "../../../lib/routes";
import { getPlanType, getSchoolId, getUser, getUserEmail } from "../../../lib/user";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./welcome.module.css";

const STR_TITLE = "Welcome to your Jigzi ";
const STR_SCHOOL_THANKS =
  "Thank you for signing up. The next step is to send us the emails of your team members so we can upgrade these accounts to Pro.";
const STR_SCHOOL_EMAIL_1 = "Look out for an email we will send to ";
const STR_SCHOOL_EMAIL_2 = " once everyone is processed.";
const STR_NEXT_STEP = "Next step...";
const STR_DONE = "Done";
const STR_SCHOOL_HELP = "Need help? Contact us at: ";
const STR_SCHOOLS_EMAIL = "schools@jigzi.org";
const STR_CAN_NOW = "You can now create, play, and share your content.";
const STR_HERE_TO_HELP = "We are here to help.";
const STR_EXPLORE = "Start exploring";
const STR_CREATE = "Start creating";
const STR_UPGRADE = "Upgrade account";

function titleEnd(plan: PlanType | null): string {
  switch (plan) {
    case null:
      return "family!";
    case "individual-basic-monthly":
    case "individual-basic-annually":
      return "Basic!";
    case "individual-pro-monthly":
    case "individual-pro-annually":
      return "Pro!";
    default:
      return "School plan!";
  }
}

/**
 * get_add_teacher_form_link: a Google form with the school's details filled in.
 * Legacy behavior: the values are not escaped (welcome/dom.rs:13-25, PB-Q-user-auth-42).
 * External contract: the entry numbers are the form's fields.
 */
function addTeachersUrl(): string {
  const user = unwrapJi(getUser());
  const school = user.account_summary?.school_name ?? user.organization ?? "";
  return `https://docs.google.com/forms/d/e/1FAIpQLSeYmxx5Dhe0yS5KuLFfet-VyP7fE3JVxP7xYnvGteTp5bw2CA/viewform?usp=pp_url&entry.751628773=${school}&entry.1836812708=${user.email}&entry.998789064=${user.given_name}&entry.328136787=${user.family_name}`;
}

export function WelcomePage(props: { /** Read once: the user comes from a payment. */ readonly subscribed: boolean }): JSX.Element {
  const root = hostAttrs("WelcomePage", styles["host"], () => ({ style: { "background-image": `url("${mediaUi("entry/user/register-complete/background.webp")}")` } }));
  const { subscribed } = props;
  // Two spaces: the title's own and the format's (PB-Q-user-auth-40).
  const title = `${STR_TITLE} ${titleEnd(getPlanType())}`;
  const isSchool = getSchoolId() !== null;
  return (
    <span {...root}>
      <a class={styles["logo"]} href="/">
        <ImgUi path="core/page-header/logo.svg" />
      </a>
      <div class={styles["content"]}>
        <div class={styles["title"]}>
          <h1 class={styles["heading"]}>{title}</h1>
          <h2 class={styles["subheading"]}>{isSchool ? STR_SCHOOL_THANKS : STR_CAN_NOW}</h2>
          <h2 class={styles["subheading"]}>{isSchool ? `${STR_SCHOOL_EMAIL_1}${getUserEmail() ?? ""}${STR_SCHOOL_EMAIL_2}` : STR_HERE_TO_HELP}</h2>
        </div>
        <div class={styles["actions"]}>
          <Show when={isSchool} fallback={<Actions subscribed={subscribed} />}>
            <ButtonRect color="blue" kind="filled" href={addTeachersUrl()} target="_blank">
              {STR_NEXT_STEP}
            </ButtonRect>
            <ButtonRect color="blue" kind="filled" href="/">
              {STR_DONE}
            </ButtonRect>
          </Show>
        </div>
        <Show when={isSchool}>
          <p class={styles["help"]}>
            {STR_SCHOOL_HELP}
            <ButtonRect kind="text" color="blue" href={`mailto:${STR_SCHOOLS_EMAIL}`}>
              {STR_SCHOOLS_EMAIL}
            </ButtonRect>
          </p>
        </Show>
      </div>
    </span>
  );
}

function Actions(props: { readonly subscribed: boolean }): JSX.Element {
  return (
    <>
      <ButtonRect color="blue" kind="filled" href={routeToString({ Home: { Search: null } })}>
        {STR_EXPLORE}
      </ButtonRect>
      <ButtonRect color="blue" kind="filled" href={routeToString({ Asset: "Studio" })}>
        {STR_CREATE}
      </ButtonRect>
      <ButtonRect color="blue" kind="filled" href={props.subscribed ? `${routeToString({ User: "Settings" })}#plan` : routeToString({ Home: { Pricing: "Individual" } })}>
        {STR_UPGRADE}
      </ButtonRect>
    </>
  );
}
