// The settings page's frame: the user's picture and links beside the sections (elements/src/entry/user/profile/landing.ts).
//
// Owns: the layout, the links' scrolling and the active link. Consumers: settings.
// Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../../lib/mutable";
import { routedOnSettled } from "../../../lib/routed";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./user-profile.module.css";

const STR_ACCOUNT = "Account";
const STR_BASIC_INFO = "Basic info";
const STR_JIGZI_FILTERS = "Jigzi content filters";
const STR_EMAIL = "Email";
const STR_LOGIN = "Login";
const STR_GOOGLE = "Google Sign-In";
const STR_PASSWORD = "Password";
const STR_PASSWORD_STARS = "************";
const STR_FIRST_NAME = "First name";
const STR_FAMILY_NAME = "Last name";
const STR_USER_NAME = "Username";
const STR_PREFERRED_LANGUAGE = "Jigzi emails you in";
const STR_RELEVANT_AGE_GROUPS = "Age groups";
const STR_RELEVANT_SUBJECTS = "Subjects";
const STR_AFFILIATION = "Affiliation";
const STR_CONNECTED_APPS = "Connected apps";
const STR_FILTER_MESSAGE =
  "A note about our filters: Ji believes in making Jewish education accessible to ALL Jews, of all ages and affiliations. If you would like to see only what Jigzi tags as relevant to you, use these filters to fine-tune your search results.";
const STR_FILTER_MESSAGE_BOLD = "If you would like to see ALL our images, resources and JIGs leave these blank.";

type SectionId = "basic-info" | "jigzi-filters" | "plan" | "connected-apps";

/** The slots; each element carries data-slot with the slot's name. */
export interface UserProfileProps {
  readonly name: string;
  readonly emailAddress: string;
  readonly isOauth: boolean;
  /** Read once. */
  readonly showPlan: boolean;
  readonly planSectionTitle: string;
  readonly pageHeader: JSX.Element;
  readonly profileImage: JSX.Element;
  readonly email: JSX.Element;
  readonly switchAuth: JSX.Element;
  readonly resetPassword: JSX.Element;
  readonly firstName: JSX.Element;
  readonly familyName: JSX.Element;
  readonly username: JSX.Element;
  readonly preferredLanguage: JSX.Element;
  readonly ageGroups: JSX.Element;
  readonly ageGroupsEdit: JSX.Element;
  readonly relevantSubjects: JSX.Element;
  readonly relevantSubjectsEdit: JSX.Element;
  readonly affiliations: JSX.Element;
  readonly affiliationsEdit: JSX.Element;
  readonly plan: JSX.Element;
  readonly showApps: boolean;
  readonly apps: JSX.Element;
  readonly popup: JSX.Element;
}

export function UserProfile(props: UserProfileProps): JSX.Element {
  let main: HTMLElement | undefined;
  const sections = new Map<SectionId, HTMLElement>();
  const active = createMutable<SectionId>("basic-info");
  const sectionRef = (id: SectionId) => (element: HTMLElement) => {
    sections.set(id, element);
  };
  // The last section whose top the scroll has reached.
  const recalculateActive = (): void => {
    let reached: SectionId = "basic-info";
    for (const [id, section] of sections) {
      if (main === undefined || main.scrollTop < section.offsetTop) break;
      reached = id;
    }
    // A short last section never comes up to the top.
    if (main !== undefined && main.scrollTop > 0 && main.scrollTop + main.clientHeight >= main.scrollHeight - 1) reached = [...sections.keys()].at(-1) ?? reached;
    active.setNeq(reached);
  };
  routedOnSettled(() => {
    // The address can name a section, such as #plan.
    for (const [id, section] of sections) if (window.location.hash === `#${id}` && id !== "basic-info") section.scrollIntoView();
    recalculateActive();
  });

  const link = (id: SectionId, text: () => string): JSX.Element => (
    <a
      class={styles["link"]}
      href={`#${id}`}
      data-active={active.signal() === id ? "true" : undefined}
      onClick={(event) => {
        event.preventDefault();
        sections.get(id)?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      {text()}
    </a>
  );
  return (
    <span class={styles["host"]} data-component="UserProfile">
      {props.pageHeader}
      <aside class={styles["aside"]}>
        <div>{props.profileImage}</div>
        <div class={styles["name"]}>{props.name}</div>
        <div class={styles["emailAddress"]}>{props.emailAddress}</div>
        <nav class={styles["nav"]}>
          {link("basic-info", () => STR_BASIC_INFO)}
          {link("jigzi-filters", () => STR_JIGZI_FILTERS)}
          <Show when={props.showPlan}>{link("plan", () => props.planSectionTitle)}</Show>
          <Show when={props.showApps}>{link("connected-apps", () => STR_CONNECTED_APPS)}</Show>
        </nav>
      </aside>
      <main class={styles["main"]} data-shadow ref={(element) => { main = element; }} onScroll={recalculateActive}>
        <div class={styles["mainWidthHolder"]}>
          <h1 class={styles["title"]}>{STR_ACCOUNT}</h1>
          <section class={styles["section"]} data-section="basic-info" ref={sectionRef("basic-info")}>
            <h2 class={styles["heading"]}>{STR_BASIC_INFO}</h2>
            <Field name={STR_EMAIL}>{props.email}</Field>
            <Show
              when={props.isOauth}
              fallback={
                <Field name={STR_PASSWORD}>
                  <div class={styles["passwordWrapper"]}>
                    <span class={styles["value"]}>{STR_PASSWORD_STARS}</span>
                    {props.resetPassword}
                  </div>
                </Field>
              }
            >
              <Field name={STR_LOGIN}>
                <div class={styles["passwordWrapper"]}>
                  <div class={[styles["value"], styles["oauth"]]}>
                    <div class={styles["oauthIcon"]}>
                      <ImgUi path="entry/user/google.svg" host={{ style: { height: "48px" } }} />
                      <span>{STR_GOOGLE}</span>
                    </div>
                    {props.switchAuth}
                  </div>
                </div>
              </Field>
            </Show>
            <Field name={STR_FIRST_NAME}>{props.firstName}</Field>
            <Field name={STR_FAMILY_NAME}>{props.familyName}</Field>
            <Field name={STR_USER_NAME}>{props.username}</Field>
            <Field name={STR_PREFERRED_LANGUAGE}>{props.preferredLanguage}</Field>
          </section>
          <section class={styles["section"]} data-section="jigzi-filters" ref={sectionRef("jigzi-filters")}>
            <h2 class={styles["heading"]}>{STR_JIGZI_FILTERS}</h2>
            <p class={styles["filterMessage"]}>
              {STR_FILTER_MESSAGE} <strong>{STR_FILTER_MESSAGE_BOLD}</strong>
            </p>
            <Tags name={STR_RELEVANT_AGE_GROUPS} edit={props.ageGroupsEdit}>
              {props.ageGroups}
            </Tags>
            <Tags name={STR_RELEVANT_SUBJECTS} edit={props.relevantSubjectsEdit}>
              {props.relevantSubjects}
            </Tags>
            <Tags name={STR_AFFILIATION} edit={props.affiliationsEdit}>
              {props.affiliations}
            </Tags>
          </section>
          <Show when={props.showPlan}>
            <section class={[styles["section"], styles["plan"]]} data-section="plan" ref={sectionRef("plan")}>
              <h2 class={styles["heading"]}>{props.planSectionTitle}</h2>
              {props.plan}
            </section>
          </Show>
          <Show when={props.showApps}>
            <section class={styles["section"]} data-section="connected-apps" ref={sectionRef("connected-apps")}>
              <h2 class={styles["heading"]}>{STR_CONNECTED_APPS}</h2>
              {props.apps}
            </section>
          </Show>
        </div>
      </main>
      {props.popup}
    </span>
  );
}

/** The label names no field: the field is not its descendant in the old tree. */
function Field(props: { readonly name: string; readonly children: JSX.Element }): JSX.Element {
  return (
    <label class={styles["label"]} for="">
      <span class={styles["key"]}>{props.name}</span>
      {props.children}
    </label>
  );
}

function Tags(props: { readonly name: string; readonly children: JSX.Element; readonly edit: JSX.Element }): JSX.Element {
  return (
    <label class={[styles["label"], styles["tagsLabel"]]} for="">
      <span class={styles["key"]}>{props.name}</span>
      <div class={[styles["value"], styles["tagsWrapper"]]}>{props.children}</div>
      {props.edit}
    </label>
  );
}
