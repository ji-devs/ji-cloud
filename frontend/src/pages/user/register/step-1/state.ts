// The fields of registration step 1, their errors and the check of the username
// (frontend/apps/crates/entry/user/src/register/pages/step_1/{state,actions}.rs).
import type { RouteOAuthUserProfile } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { Step1Data } from "../state";

const STR_EMPTY = "Can't be empty!";
const STR_USERNAME_TAKEN = "Sorry, this username is taken. Please try another.";
const STR_UNDER_18 = "You must be at least 18 to register with Jigzi.";

export type NameField = "firstname" | "lastname" | "username";

interface Field<T> {
  readonly value: Mutable<T>;
  /** Empty: no error. */
  readonly error: Mutable<string>;
}

export interface Step1State {
  readonly oauthProfile: RouteOAuthUserProfile | null;
  readonly usernameTakenLoader: AsyncLoader;
  readonly names: Readonly<Record<NameField, Field<string>>>;
  readonly over18: Field<boolean>;
}

function createField<T>(value: T): Field<T> {
  return { value: createMutable(value), error: createMutable("") };
}

export function createStep1State(oauthProfile: RouteOAuthUserProfile | null): Step1State {
  return {
    oauthProfile,
    usernameTakenLoader: createAsyncLoader(),
    names: {
      // Legacy behavior: Google's names are taken untrimmed (state.rs:26-31, PB-Q-user-auth-30).
      firstname: createField(oauthProfile?.given_name ?? ""),
      lastname: createField(oauthProfile?.family_name ?? ""),
      username: createField(""),
    },
    over18: createField(false),
  };
}

/** An input: the error of this field goes, whatever the text. */
export function setField<T>(field: Field<T>, value: T): void {
  field.error.set("");
  field.value.set(value);
}

export function submit(state: Step1State, onNext: (data: Step1Data) => void): void {
  const { firstname, lastname, username } = state.names;
  let ready = true;
  if (!state.over18.value.get()) {
    state.over18.error.set(STR_UNDER_18);
    ready = false;
  }
  for (const field of [firstname, lastname, username]) {
    if (field.value.get() !== "") continue;
    field.error.set(STR_EMPTY);
    ready = false;
  }
  if (!ready) return;
  const name = username.value.get();
  state.usernameTakenLoader.load(async (run, client) => {
    // Legacy behavior: any failure of the lookup reads as a free name (actions.rs:55-68, PB-Q-user-auth-29).
    const answer = await run(client.noAuth("user.UserLookup", {}, { name }));
    if (answer.ok) {
      username.error.set(STR_USERNAME_TAKEN);
      return;
    }
    // Legacy behavior: the fields as they are now, not as they were checked (actions.rs:46-53, PB-Q-user-auth-50).
    onNext({ firstname: firstname.value.get(), lastname: lastname.value.get(), username: username.value.get(), oauthProfile: state.oauthProfile });
  });
}
