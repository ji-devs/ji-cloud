// One school: the bar of buttons over the form, or over the internal name editor.
//
// Consumers: schools. Cases: ../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { SchoolId } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { PageFailed, PageNotFound } from "../../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { ask } from "../../ask";
import { askBeforeLosing, forgetUnsaved } from "../../unsaved";
import { navigateTo } from "../actions";
import { STR_UNVERIFY } from "../table/school-table";
import { loadSchool, saveSchool, setVerified } from "./actions";
import { Members } from "./members";
import styles from "./school-details.module.css";
import { SchoolForm } from "./school-form";
import { saveName } from "./school-name/actions";
import { SchoolNameEditor } from "./school-name/school-name-editor";
import { createSchoolNameState, nameChange, type SchoolNameState } from "./school-name/state";
import { createSchoolDetailsState, isSchoolChanged, isUnsaved, type EditableAdminSchool, type SchoolDetailsState } from "./state";

const STR_DETAILS = "School Details";
const STR_CANCEL = "Cancel";
const STR_SAVE_NAME = "Save internal name";
const STR_VERIFY = "Verify school";
const STR_CHANGE_NAME = "Change internal name";
const STR_SAVE = "Save school";
const STR_SCHOOL = "School";
const STR_ACCOUNT = "Account";
const STR_MEMBERS = "Members";
const STR_CUSTOMER_ID = "Stripe Customer ID";

export interface SchoolDetailsProps {
  /** Read once. */
  schoolId: SchoolId;
}

export function SchoolDetails(props: SchoolDetailsProps): JSX.Element {
  const state = createSchoolDetailsState(props.schoolId);
  loadSchool(state);
  askBeforeLosing(() => isUnsaved(state));
  return (
    <>
      <WindowLoaderBlock visible={state.loader.isLoading() || state.tasks.isRunning()} />
      <Show when={state.problem.signal()} keyed>
        {(problem) => (problem === "NotFound" ? <PageNotFound /> : <PageFailed onRetry={() => loadSchool(state)} />)}
      </Show>
      <Show when={state.school.signal()} keyed>
        {(school) => <School details={state} school={school} />}
      </Show>
    </>
  );
}

function School(props: { details: SchoolDetailsState; school: EditableAdminSchool }): JSX.Element {
  const { details, school } = props;
  return (
    <span class={styles["host"]} data-component="SchoolDetails">
      <div class={styles["heading"]}>
        <div>
          <div class={styles["generalSummary"]}>{STR_DETAILS}</div>
        </div>
        <div>
          <Show when={details.editingName.signal()} fallback={<SchoolButtons details={details} school={school} />} keyed>
            {(name) => <NameButtons details={details} name={name} />}
          </Show>
        </div>
      </div>
      <Show when={details.editingName.signal()} keyed>
        {(name) => (
          <div class={styles["inputContainer"]}>
            <SchoolNameEditor name={name} />
          </div>
        )}
      </Show>
      <Section details={details} title={STR_SCHOOL}>
        <span class={styles["inputs"]}>
          <SchoolForm school={school} />
        </span>
      </Section>
      <Section details={details} title={STR_ACCOUNT}>
        <Show when={details.account.signal()} keyed>
          {(account) => (
            <span>
              <InputWrapper label={STR_CUSTOMER_ID}>
                <input type="text" disabled value={account.stripe_customer_id ?? ""} />
              </InputWrapper>
            </span>
          )}
        </Show>
      </Section>
      <Section details={details} title={STR_MEMBERS}>
        <Members details={details} />
      </Section>
    </span>
  );
}

/** Out of sight, without its title, while the internal name is edited: what it holds stays as it is. */
function Section(props: { details: SchoolDetailsState; title: string; children: JSX.Element }): JSX.Element {
  const isShown = (): boolean => props.details.editingName.signal() === null;
  return (
    <div class={[styles["inputContainer"], isShown() ? undefined : styles["isHidden"]]}>
      <Show when={isShown()}>
        <h2 class={styles["sectionTitle"]}>{props.title}</h2>
      </Show>
      {props.children}
    </div>
  );
}

function SchoolButtons(props: { details: SchoolDetailsState; school: EditableAdminSchool }): JSX.Element {
  const { details, school } = props;
  const verify = (): void => {
    if (school.verified)
      ask(STR_UNVERIFY, (isConfirmed) => {
        if (isConfirmed) setVerified(details, false);
      });
    else setVerified(details, true);
  };
  const cancel = (): void => {
    forgetUnsaved();
    navigateTo(null);
  };
  const editName = (): void => details.editingName.set(createSchoolNameState(details, school.internalSchoolName));
  return (
    <div class={styles["buttons"]}>
      <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", cancel) }}>
        {STR_CANCEL}
      </ButtonRect>
      <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", verify) }}>
        {school.verified ? STR_UNVERIFY.title : STR_VERIFY}
      </ButtonRect>
      <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", editName) }}>
        {STR_CHANGE_NAME}
      </ButtonRect>
      <ButtonRect kind="filled" color="blue" disabled={!isSchoolChanged(school)} host={{ ref: onCapture("click", () => saveSchool(details)) }}>
        {STR_SAVE}
      </ButtonRect>
    </div>
  );
}

function NameButtons(props: { details: SchoolDetailsState; name: SchoolNameState }): JSX.Element {
  const { details, name } = props;
  const save = (): void => {
    const change = nameChange(name);
    if (change !== null) saveName(name, change);
  };
  return (
    <div class={styles["buttons"]}>
      <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => details.editingName.set(null)) }}>
        {STR_CANCEL}
      </ButtonRect>
      <ButtonRect kind="filled" color="blue" disabled={nameChange(name) === null} host={{ ref: onCapture("click", save) }}>
        {STR_SAVE_NAME}
      </ButtonRect>
    </div>
  );
}
