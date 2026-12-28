// The fields of registration step 1, their errors and the check of the username
// (frontend/apps/crates/entry/user/src/register/pages/step_1/{state,actions}.rs).
import type { RouteOAuthUserProfile } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { trim } from "../../../../lib/trim";
import type { Step1Data } from "../state";

const STR_EMPTY = "Can't be empty!";
const STR_USERNAME_TAKEN = "Sorry, this username is taken. Please try another.";
const STR_NOT_CHECKED = "We couldn’t check this username. Please try again.";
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
      firstname: createField(trim(oauthProfile?.given_name ?? "")),
      lastname: createField(trim(oauthProfile?.family_name ?? "")),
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
  // What was checked goes on, whatever the fields hold when the answer comes.
  const data: Step1Data = { firstname: firstname.value.get(), lastname: lastname.value.get(), username: username.value.get(), oauthProfile: state.oauthProfile };
  state.usernameTakenLoader.load(async (run, client) => {
    const { result, status } = await run(client.noAuthStatus("user.UserLookup", {}, { name: data.username }));
    if (result.ok) username.error.set(STR_USERNAME_TAKEN);
    else if (status === 404) onNext(data);
    else username.error.set(STR_NOT_CHECKED);
  });
}
