// The first page of a school plan: which school it is for (frontend/apps/crates/entry/user/src/school_start/dom.rs).
//
// Consumers: pages/user/router.tsx. Cases: school-start.test.tsx.
import type { JSX } from "@solidjs/web";
import type { RoutePlanType } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { NO_AUTH_ROUTE, redirect } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputLocation } from "../../../ui/input-location/input-location";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { AuthPage } from "../auth-page";
import { SCHOOL_TRIAL_PERIOD } from "../plans";
import { save } from "./actions";
import styles from "./school-start.module.css";
import { createSchoolStartState, type SchoolStartState } from "./state";

const STR_TITLE = "Start a school plan";
const STR_TRIAL = `Try Jigzi School FREE for ${SCHOOL_TRIAL_PERIOD} days`;
const STR_WHO = "Who is this plan for?";
const STR_NAME = "School/Organization*";
const STR_LOCATION = "Location";
const STR_CONTINUE = "Continue";

export interface SchoolStartPageProps {
  /**
   * Both read once. Legacy behavior: an individual plan is taken too (school_start/state.rs:20-37,
   * PB-Q-user-account-36).
   */
  readonly planType: RoutePlanType;
  readonly promo: string | null;
}

/** Signed out, nothing but the way to the sign-in page. */
export function SchoolStartPage(props: SchoolStartPageProps): JSX.Element {
  const user = getUser();
  if (user === null) {
    redirect(NO_AUTH_ROUTE);
    return null;
  }
  return <SchoolStart state={createSchoolStartState(user, props.planType, props.promo)} />;
}

function SchoolStart(props: { readonly state: SchoolStartState }): JSX.Element {
  const { state } = props;
  // Legacy behavior: a place chosen from Google's list is stored as text, one that came back as an object shows an empty
  // field and is sent all the same (school_start/dom.rs:51-56, PB-Q-user-account-35).
  const shownLocation = (): string => {
    const location = state.location.signal()?.value;
    return typeof location === "string" ? location : "";
  };
  return (
    <div data-component="SchoolStart">
      <AuthPage img="entry/user/side/main.webp">
        <main class={styles["main"]}>
          <h1 class={styles["title"]}>{STR_TITLE}</h1>
          <h2 class={styles["heading"]}>{STR_TRIAL}</h2>
          <hr class={styles["line"]} />
          <h2 class={styles["heading"]}>{STR_WHO}</h2>
          <div class={styles["inputs"]}>
            <InputWrapper label={STR_NAME}>
              <input
                value={state.name.signal()}
                form=""
                data-shadow
                data-testid="schoolStart.name"
                ref={(element) => onCapture("input", () => state.name.set(element.value))(element)}
              />
            </InputWrapper>
            <InputWrapper label={STR_LOCATION}>
              <InputLocation locationAsString={shownLocation()} testId="schoolStart.location" onGoogleLocation={({ rawJson }) => state.location.set({ value: rawJson })} />
            </InputWrapper>
          </div>
          <ButtonRect host={{ class: styles["continue"], ref: onCapture("click", () => save(state)) }}>{STR_CONTINUE}</ButtonRect>
        </main>
      </AuthPage>
    </div>
  );
}
