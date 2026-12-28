// The settings page: the user's data, filters and plan (frontend/apps/crates/entry/user/src/settings/dom/mod.rs).
//
// Consumers: pages/user/router.tsx. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { UserAccountSummary } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { codeToDisplayName, EMAIL_LANGUAGES } from "../../../lib/languages";
import { onCapture } from "../../../lib/listen";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { redirectToNoAuth } from "../../../lib/return-page";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { EditableProfileImage } from "../../../ui/editable-profile-image/editable-profile-image";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { PageHeader } from "../../../ui/page-header/page-header";
import { error } from "../../../ui/toasts/toasts";
import { PageFailed } from "../../../ui/page-message/page-message";
import { PillClose } from "../../../ui/pill-close/pill-close";
import { isIndividualPlan } from "../plans";
import { loadInitialData, loadPortalLink, saveProfile, sendResetPassword } from "./actions";
import { ConnectedApps } from "./connected-apps";
import { optionsOf } from "./options";
import { OptionsPopup } from "./options-popup";
import { FullPlan, PartialPlan } from "./plan-section";
import { SettingsModals, type Modal } from "./settings-modals";
import { createSettingsState, type ActivePopup, type SettingsState } from "./state";
import { UserProfile } from "./user-profile";

const STR_FIRST_NAME_NEEDED = "Please enter your first name.";
const STR_EDIT = " Edit";
const STR_RESET = "Reset";
const STR_RESET_PASSWORD_SENT = "Email sent to ";
const STR_SWITCH_AUTH = "Switch to Email/Password Login";
const STR_MY_PLAN = "My current plan";
const STR_SCHOOL_PLAN = "School plan";

const LOCK_ICON = "entry/user/profile/lock-blue.svg";
const PENCIL_ICON = "core/inputs/pencil-blue-darker.svg";

/** A name is saved once the typing pauses, or when its field is left. */
const TYPING_PAUSE_MS = 800;

/** Signed out, nothing but the way to the sign-in page. */
export function SettingsPage(): JSX.Element {
  if (getUser() === null) {
    redirectToNoAuth(401);
    return null;
  }
  return <SettingsOfUser />;
}

function SettingsOfUser(): JSX.Element {
  const state = createSettingsState();
  loadInitialData(state);
  routedOnCleanup(() => {
    state.loader.cancel();
    state.portalLoader.cancel();
  });
  const account = routedMemo(() => ({ summary: getUser()?.account_summary ?? null }));
  return (
    <Show
      when={state.profileStatus.signal() !== "failed"}
      fallback={
        <>
          <PageHeader />
          <PageFailed onRetry={() => loadInitialData(state)} />
        </>
      }
    >
      <Show when={emitted(account)} keyed>
        {({ summary }) => <Settings state={state} account={summary} />}
      </Show>
    </Show>
  );
}

function Settings(props: { readonly state: SettingsState; readonly account: UserAccountSummary | null }): JSX.Element {
  const { state, account } = props;
  const { user } = state;
  const planType = account?.plan_type ?? null;
  // A teacher of a school sees the plan's name alone.
  const showsAll = planType !== null && (isIndividualPlan(planType) || account?.is_admin === true);
  const modal = createMutable<Modal | null>(null);
  if (showsAll) {
    routedEffect(
      () => ({ plan: state.planInfo.signal() }),
      ({ plan }) => {
        if (plan !== null) loadPortalLink(state);
      },
    );
  }
  const planSectionTitle = planType === null || isIndividualPlan(planType) ? STR_MY_PLAN : STR_SCHOOL_PLAN;
  return (
    <>
      <UserProfile
        name={`${user.givenName.signal()} ${user.familyName.signal()}`}
        emailAddress={user.email.signal()}
        isOauth={user.isOauth.signal()}
        showPlan={planType !== null}
        planSectionTitle={planSectionTitle}
        pageHeader={<PageHeader host={{ "data-slot": "page-header" }} />}
        profileImage={
          <EditableProfileImage
            imageId={user.profileImage.signal()}
            givenName={user.givenName.signal()}
            familyName={user.familyName.signal()}
            onSave={(imageId) => {
              user.profileImage.set(imageId);
              saveProfile(state);
            }}
          />
        }
        email={
          <InputWrapper
            icon={<ImgUi path={LOCK_ICON} host={{ "data-slot": "icon", style: { width: "14px" } }} />}
            host={{ "data-slot": "email", ref: onCapture("click", () => modal.set("changeEmail")) }}
          >
            <input value={user.email.signal()} readonly data-testid="settings.email" />
          </InputWrapper>
        }
        switchAuth={
          <div data-slot="switch-auth">
            <ButtonRect kind="outline" color="blue" size="regular" host={{ ref: onCapture("click", () => modal.set("enablePassword")) }}>
              {STR_SWITCH_AUTH}
            </ButtonRect>
          </div>
        }
        resetPassword={<ResetPassword state={state} />}
        firstName={<NameInput state={state} slot="first-name" name={user.givenName} testId="settings.givenName" isNeeded />}
        familyName={<NameInput state={state} slot="family-name" name={user.familyName} testId="settings.familyName" />}
        username={<Username username={user.username} />}
        preferredLanguage={
          <InputSelect value={user.languageEmails.signal() === "" ? "" : codeToDisplayName(user.languageEmails.signal())} host={{ "data-slot": "preferred-language", "data-testid": "settings.language" }}>
            <For each={EMAIL_LANGUAGES}>
              {(language) => (
                <InputSelectOption
                  selected={user.languageEmails.signal() === language.code}
                  // Whatever `selected` says (settings/dom/mod.rs:175-178).
                  onSelected={() => {
                    user.languageEmails.set(language.code);
                    saveProfile(state);
                  }}
                >
                  {language.displayName}
                </InputSelectOption>
              )}
            </For>
          </InputSelect>
        }
        ageGroups={<Pills state={state} kind="ageRanges" slot="age-groups" />}
        ageGroupsEdit={<EditButton state={state} kind="ageRanges" slot="age-groups-edit" />}
        relevantSubjects={<Pills state={state} kind="subjects" slot="relevant-subjects" />}
        relevantSubjectsEdit={<EditButton state={state} kind="subjects" slot="relevant-subjects-edit" />}
        affiliations={<Pills state={state} kind="affiliations" slot="affiliations" />}
        affiliationsEdit={<EditButton state={state} kind="affiliations" slot="affiliations-edit" />}
        plan={showsAll ? <FullPlan state={state} /> : account !== null && <PartialPlan account={account} />}
        showApps={state.apps.signal().length > 0}
        apps={<ConnectedApps state={state} />}
        popup={
          <Show when={state.activePopup.signal()} keyed>
            {(kind) => <OptionsPopup state={state} kind={kind} />}
          </Show>
        }
      />
      <SettingsModals state={state} modal={modal} />
    </>
  );
}

function NameInput(props: { readonly state: SettingsState; readonly slot: string; readonly name: Mutable<string>; readonly testId: string; readonly isNeeded?: boolean }): JSX.Element {
  const { state, name } = props;
  let typing: ReturnType<typeof setTimeout> | undefined;
  // The saved name. A field that is needed goes back to it when it is left empty.
  let lastName = name.get();
  const save = (): void => {
    if (typing === undefined) return;
    clearTimeout(typing);
    typing = undefined;
    // While the field is empty, another name may be on its way.
    if (props.isNeeded === true && name.get().trim() === "") return;
    saveProfile(state);
  };
  const leave = (): void => {
    if (props.isNeeded === true && name.get().trim() === "") {
      clearTimeout(typing);
      typing = undefined;
      name.set(lastName);
      error(STR_FIRST_NAME_NEEDED);
      return;
    }
    save();
  };
  const change = (value: string): void => {
    if (typing === undefined && name.get().trim() !== "") lastName = name.get();
    name.set(value);
    clearTimeout(typing);
    typing = setTimeout(save, TYPING_PAUSE_MS);
  };
  routedOnCleanup(save);
  return (
    <InputWrapper icon={<ImgUi path={PENCIL_ICON} host={{ "data-slot": "icon" }} />} host={{ "data-slot": props.slot }}>
      <input
        value={name.signal()}
        disabled={state.profileStatus.signal() !== "ready"}
        data-testid={props.testId}
        ref={[(element: HTMLInputElement) => onCapture("input", () => change(element.value))(element), onCapture("change", leave)]}
      />
    </InputWrapper>
  );
}

/** It cannot be changed. */
function Username(props: { readonly username: Mutable<string> }): JSX.Element {
  return (
    <InputWrapper
      icon={<ImgUi path={LOCK_ICON} host={{ "data-slot": "icon", style: { width: "14px" } }} />}
      host={{ "data-slot": "username" }}
    >
      <input value={props.username.signal()} readonly data-testid="settings.username" />
    </InputWrapper>
  );
}

function EditButton(props: { readonly state: SettingsState; readonly kind: ActivePopup; readonly slot: string }): JSX.Element {
  return (
    <ButtonRect kind="outline" color="blue" size="regular" host={{ "data-slot": props.slot, ref: onCapture("click", () => props.state.activePopup.set(props.kind)) }}>
      {STR_EDIT}
    </ButtonRect>
  );
}

function Pills(props: { readonly state: SettingsState; readonly kind: ActivePopup; readonly slot: string }): JSX.Element {
  const { state, kind } = props;
  return (
    <span style={{ display: "contents" }} data-slot={props.slot}>
      <For each={state.user[kind].signal()}>{(id) => <Pill state={state} kind={kind} id={id} />}</For>
    </span>
  );
}

/** Nothing for one that the lists do not have (any more). */
function Pill(props: { readonly state: SettingsState; readonly kind: ActivePopup; readonly id: string }): JSX.Element {
  const label = routedMemo(() => {
    const metadata = props.state.metadata.signal();
    return optionsOf(metadata, props.kind).find(({ id }) => id === props.id)?.name;
  });
  return <Show when={emitted(label)}>{(name) => <PillClose label={name()} />}</Show>;
}

/** Built anew with each status. */
function ResetPassword(props: { readonly state: SettingsState }): JSX.Element {
  const { state } = props;
  return (
    <Show when={state.resetPasswordStatus.signal()} keyed>
      {(status) =>
        status === "sent" ? (
          <p data-slot="reset-password">{`${STR_RESET_PASSWORD_SENT}${state.user.email.get()}`}</p>
        ) : (
          <div data-slot="reset-password">
            {/* Legacy behavior: the button names the slot of another one, which does nothing here
                (settings/dom/mod.rs:290, PB-Q-user-account-08). */}
            <ButtonRect
              kind="outline"
              color="blue"
              size="regular"
              disabled={status === "loading" || state.profileStatus.signal() !== "ready"}
              host={{ "data-slot": "relevant-subjects-edit", ref: onCapture("click", () => sendResetPassword(state)) }}
            >
              {STR_RESET}
            </ButtonRect>
          </div>
        )
      }
    </Show>
  );
}
