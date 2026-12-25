// Creating the profile at the end of a registration
// (frontend/apps/crates/entry/user/src/register/pages/step_3/{state,actions}.rs).
import type { AffiliationId, AgeRangeId, Client, CreateProfileRequest, SubjectId } from "../../../../contract/index";
import type { Run } from "../../../../lib/async-loader";
import { createBrowserAuthEnv } from "../../../../lib/auth";
import { takeReturnPage } from "../../../../lib/return-page";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { saveCsrfToken } from "../../../../lib/storage";
import { error as toastError } from "../../../../ui/toasts/toasts";
import type { Step1Data, Step2Data } from "../state";

const STR_NOT_AUTHORIZED = "Please log in again to finish signing up.";
const STR_USER_EXISTS = "This username has just been taken. Please go back to step 1 and choose another.";
const STR_NOT_SAVED = "We couldn’t finish signing you up. Please try again in a moment.";

const DEFAULT_TIMEZONE = "UTC";

export interface Interests {
  readonly ages: ReadonlySet<AgeRangeId>;
  readonly affiliations: ReadonlySet<AffiliationId>;
  readonly subjects: ReadonlySet<SubjectId>;
}

/**
 * The request. A value that is not set has no key (shared/rust/src/domain/user.rs CreateProfileRequest).
 * The site is in English only, and nothing asks for the spoken languages: the one for emails stands for them.
 * The place is JSON text inside a JSON string, as the API reads it.
 * The time zone is the browser's.
 */
export function createProfileRequest(step1: Step1Data, step2: Step2Data, interests: Interests): CreateProfileRequest {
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
    timezone: browserTimezone(),
    opt_into_edu_resources: step2.marketing,
    ...(step2.organization === null ? {} : { organization: step2.organization }),
    ...list("persona", step2.persona),
    ...list("subjects", interests.subjects),
    ...list("age_ranges", interests.ages),
    ...list("affiliations", interests.affiliations),
    location: step2.locationJson,
  };
}

/** The API refuses a name that it does not know, such as the one of a browser that cannot tell. */
function browserTimezone(): string {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
  return !timeZone || timeZone === "Etc/Unknown" ? DEFAULT_TIMEZONE : timeZone;
}

function errorMessage(status: number): string {
  switch (status) {
    case 401:
      return STR_NOT_AUTHORIZED;
    case 409:
      return STR_USER_EXISTS;
    default:
      return STR_NOT_SAVED;
  }
}

export async function createProfile(run: Run, client: Pick<Client, "withAuthStatus">, request: CreateProfileRequest): Promise<void> {
  const first = await run(client.withAuthStatus("user.profile.Create", {}, request));
  // The browser can know a newer time zone than the API.
  const isRefused = first.status === 400 && request.timezone !== DEFAULT_TIMEZONE;
  const { result, status } = isRefused ? await run(client.withAuthStatus("user.profile.Create", {}, { ...request, timezone: DEFAULT_TIMEZONE })) : first;
  if (result.ok) {
    saveCsrfToken(result.value.csrf);
    const page = takeReturnPage();
    // A page of another app, and one that has to see the new user, needs a page load.
    if (page !== undefined) createBrowserAuthEnv().assign(`${window.location.origin}${page}`);
    else goToUrl(routeToString({ User: { Welcome: { subscribed: false } } }));
    return;
  }
  toastError(errorMessage(status));
}
