// The toasts of failed account and billing requests (Display of AccountError and BillingError,
// shared/rust/src/error/{account,billing,service}.rs, after utils/src/fetch.rs:51-62).
//
// Consumers: the users and schools pages of the admin bundle; settings, school-start, subscribe1 and subscribe2 of the user
// bundle. Cases: payment-toasts.test.ts.
import type { AccountError, BillingError, FetchError, Result, ServiceError, ServiceKindError } from "../../contract/index";
import { error, fetchErrorMessage } from "../toasts/toasts";
import { planName } from "./plan-names";

const STR_INTERNAL_SERVER_ERROR = "Internal server error";
const STR_FORBIDDEN = "Forbidden";

const SERVICE_NAMES: Readonly<Record<ServiceKindError, string>> = {
  Algolia: "Algolia",
  S3: "S3",
  GoogleCloudStorage: "Google Cloud Storage",
  GoogleOAuth: "Google OAuth",
  GoogleCloudAccessKeyStore: "Google Cloud Access Key Store",
  Mail: "Sendgrid Mail",
  UploadCleaner: "Media Upload Cleaner",
  GoogleTranslate: "Google Translate",
  Stripe: "Stripe",
  Claude: "Claude suggestions",
  Recraft: "Recraft",
  Gemini: "Gemini",
};

/**
 * Legacy behavior: the server writes a failure of Stripe as the string "Stripe", which the old client cannot read
 * (shared/rust/src/error/account.rs:25-32, billing.rs:25-32: the field exists for the server only). So it shows the message
 * of an unreadable answer and never "Stripe error" (PB-T030-001).
 */
const UNREAD = null;

function serviceErrorMessage(failure: ServiceError): string {
  if (typeof failure === "object") return SERVICE_NAMES[failure.DisabledService];
  switch (failure) {
    case "InternalServerError":
      return STR_INTERNAL_SERVER_ERROR;
    case "Forbidden":
      return STR_FORBIDDEN;
    case "ResourceNotFound":
      return "Resource not found";
  }
}

export function accountErrorMessage(failure: AccountError): string | typeof UNREAD {
  switch (failure) {
    case "InternalServerError":
      return STR_INTERNAL_SERVER_ERROR;
    case "Stripe":
      return UNREAD;
    case "UserHasAccount":
      return "User already has an existing account";
    case "Forbidden":
      return STR_FORBIDDEN;
  }
  if ("Service" in failure) return serviceErrorMessage(failure.Service);
  if ("SchoolNameExists" in failure) return `A school name of ${failure.SchoolNameExists} already exists`;
  if ("SchoolExists" in failure) return `A school using a name with ID ${failure.SchoolExists} already exists`;
  return "NotFound" in failure ? failure.NotFound : failure.BadRequest;
}

export function billingErrorMessage(failure: BillingError): string | typeof UNREAD {
  switch (failure) {
    case "InternalServerError":
      return STR_INTERNAL_SERVER_ERROR;
    case "Stripe":
      return UNREAD;
    case "MissingStripeSignature":
      return "Missing Stripe signature";
    case "InvalidSetupIntentId":
      return "Invalid Setup Intent ID";
    case "NoActiveSubscription":
      return "No active subscription for user";
    case "SubscriptionNotPaused":
      return "The current subscription is not paused";
    case "NoCanceledSubscription":
      return "No canceled subscription for user";
    case "SubscriptionExists":
      return "Account has an existing subscription";
    case "SchoolNotFound":
      return "School not found";
    case "Forbidden":
      return STR_FORBIDDEN;
  }
  if ("Service" in failure) return serviceErrorMessage(failure.Service);
  if ("NotFound" in failure) return `Not found: ${failure.NotFound}`;
  if ("IncorrectPlanType" in failure) return `Incorrect plan type. Expected ${failure.IncorrectPlanType.expected}, found ${failure.IncorrectPlanType.found}.`;
  if ("InvalidPromotionCode" in failure) return `Invalid promotion code ${failure.InvalidPromotionCode}`;
  const { upgrade_to: to, upgrade_from: from } = failure.InvalidUpgradePlanType;
  return `Cannot upgrade to ${planName(to)} from ${planName(from)}`;
}

/** toast_on_err: shows the error of a failed answer and hands the answer back. */
function toastOnErrOf<T, E extends AccountError | BillingError>(answer: Result<T, FetchError<E>>, message: (failure: E) => string | typeof UNREAD): Result<T, FetchError<E>> {
  if (answer.ok) return answer;
  const failure = answer.error;
  if (failure.kind !== "Response") error(fetchErrorMessage(failure));
  else {
    const body = failure.error;
    const isConfigError = typeof body === "object" && ("JsonPayloadError" in body || "QueryPayloadError" in body || "PathError" in body);
    if (isConfigError) error(fetchErrorMessage({ kind: "Response", error: body }));
    else {
      const text = message(body);
      error(text === UNREAD ? fetchErrorMessage({ kind: "Parse" }) : `Error: ${text}`);
    }
  }
  return answer;
}

export function toastOnAccountErr<T>(answer: Result<T, FetchError<AccountError>>): Result<T, FetchError<AccountError>> {
  return toastOnErrOf(answer, accountErrorMessage);
}

export function toastOnBillingErr<T>(answer: Result<T, FetchError<BillingError>>): Result<T, FetchError<BillingError>> {
  return toastOnErrOf(answer, billingErrorMessage);
}
