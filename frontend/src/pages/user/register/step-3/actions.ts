// Creating the profile at the end of a registration
// (frontend/apps/crates/entry/user/src/register/pages/step_3/{state,actions}.rs).
import type { AffiliationId, AgeRangeId, Client, CreateProfileRequest, SubjectId } from "../../../../contract/index";
import type { Run } from "../../../../lib/async-loader";
import { createBrowserAuthEnv } from "../../../../lib/auth";
import { panic } from "../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { takeReturnPage } from "../../../../lib/return-page";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { saveCsrfToken } from "../../../../lib/storage";
import type { Step2Data } from "../state";

const STR_NOT_AUTHORIZED = "Not authorized!";
const STR_USER_EXISTS = "User already exists!";
const STR_EMPTY_USERNAME = "Empty username!";

export interface Interests {
  readonly ages: ReadonlySet<AgeRangeId>;
  readonly affiliations: ReadonlySet<AffiliationId>;
  readonly subjects: ReadonlySet<SubjectId>;
}

/**
 * The request. A value that is not set has no key (shared/rust/src/domain/user.rs CreateProfileRequest).
 * Legacy behavior: the age, the app's language and the time zone are fixed (actions.rs:42-60, PB-Q-user-auth-35), and the
 * place is JSON text inside a JSON string (actions.rs:61-63, PB-Q-user-auth-36).
 * The old order of the ids was that of a HashSet (PB-Q-user-auth-37); here it is the order of the clicks.
 */
export function createProfileRequest(step2: Step2Data, interests: Interests): CreateProfileRequest {
  const { step1 } = step2;
  const picture = step1.oauthProfile?.profile_picture ?? null;
  const list = <K extends string, T>(key: K, values: Iterable<T>): Partial<Record<K, T[]>> => {
    const all = [...values];
    const field: Partial<Record<K, T[]>> = {};
    if (all.length > 0) field[key] = all;
    return field;
  };
  return {
    username: step1.username,
    over_18: true,
    given_name: step1.firstname,
    family_name: step1.lastname,
    ...(picture === null ? {} : { profile_image_url: picture }),
    language_app: "en",
    language_emails: step2.language,
    languages_spoken: [step2.language],
    timezone: "Asia/Jerusalem",
    opt_into_edu_resources: step2.marketing,
    ...(step2.organization === null ? {} : { organization: step2.organization }),
    ...list("persona", step2.persona),
    ...list("subjects", interests.subjects),
    ...list("age_ranges", interests.ages),
    ...list("affiliations", interests.affiliations),
    location: step2.locationJson,
  };
}

function errorMessage(status: number): string | null {
  switch (status) {
    case 401:
      return STR_NOT_AUTHORIZED;
    case 409:
      return STR_USER_EXISTS;
    case 422:
      return STR_EMPTY_USERNAME;
    default:
      return null;
  }
}

export async function createProfile(run: Run, client: Pick<Client, "withAuthStatus">, request: CreateProfileRequest): Promise<void> {
  const { result, status } = await run(client.withAuthStatus("user.profile.Create", {}, request));
  if (result.ok) {
    saveCsrfToken(result.value.csrf);
    const page = takeReturnPage();
    // A page of another app, and one that has to see the new user, needs a page load.
    if (page !== undefined) createBrowserAuthEnv().assign(`${window.location.origin}${page}`);
    else goToUrl(routeToString({ User: { Welcome: { subscribed: false } } }));
    return;
  }
  const message = errorMessage(status);
  if (message !== null) {
    createBrowserAuthEnv().alert(message);
    return;
  }
  // Legacy behavior: any other failure is a crash (actions.rs:80-83, PB-Q-user-auth-38).
  if (isDebugLog(REMOTE_TARGET)) console.error("unexpected technical error!");
  panic(result.error.kind);
}
